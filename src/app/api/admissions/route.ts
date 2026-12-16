import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, dayRange, handle, json, parseDate, readJson, requireUser } from "@/lib/api";
import { admissionSchema } from "@/lib/validation";
import { ADMISSION_STATUSES } from "@/lib/constants";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
  return handle(async () => {
    await requireUser();
    const sp = new URL(req.url).searchParams;
    const where: Prisma.AdmissionWhereInput = {};

    const status = sp.get("status");
    if (status && (ADMISSION_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }
    const patientId = sp.get("patientId");
    if (patientId) where.patientId = patientId;

    const from = sp.get("from");
    const to = sp.get("to");
    if (from || to) {
      where.admittedAt = {
        ...(from ? { gte: dayRange(from).start } : {}),
        ...(to ? { lte: dayRange(to).end } : {}),
      };
    }

    const q = sp.get("q")?.trim();
    if (q) {
      where.OR = [
        { patient: { fullName: { contains: q } } },
        { patient: { uhid: { contains: q } } },
        { doctor: { name: { contains: q } } },
        { bed: { bedNumber: { contains: q } } },
      ];
    }

    const admissions = await prisma.admission.findMany({
      where,
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, department: true } },
        bed: { include: { ward: { select: { id: true, name: true, type: true } } } },
        discharge: { select: { id: true, dischargeAt: true, isOverride: true } },
      },
      orderBy: { admittedAt: "desc" },
      take: 500,
    });

    return json({ admissions });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "RECEPTION", "DOCTOR"]);
    const body = admissionSchema.parse(await readJson(req));
    const admittedAt = body.admittedAt ? parseDate(body.admittedAt, "Admission time") : new Date();

    if (admittedAt.getTime() > Date.now() + 15 * 60 * 1000) {
      throw new ApiError(422, "Admission time cannot be in the future.");
    }

    const admission = await prisma.$transaction(async (tx) => {
      const [patient, doctor, bed] = await Promise.all([
        tx.patient.findUnique({ where: { id: body.patientId } }),
        tx.doctor.findUnique({ where: { id: body.doctorId } }),
        tx.bed.findUnique({ where: { id: body.bedId }, include: { ward: true } }),
      ]);
      if (!patient) throw new ApiError(404, "Selected patient was not found.");
      if (!doctor) throw new ApiError(404, "Selected doctor was not found.");
      if (!bed) throw new ApiError(404, "Selected bed was not found.");

      if (bed.status !== "AVAILABLE") {
        throw new ApiError(
          409,
          `Bed ${bed.bedNumber} is not available (current status: ${bed.status}). Please pick an available bed.`
        );
      }

      const activeAdmission = await tx.admission.findFirst({
        where: { patientId: body.patientId, status: "ADMITTED" },
      });
      if (activeAdmission) {
        throw new ApiError(409, "This patient already has an active admission.");
      }

      // Atomic guard: only one request can move the bed from AVAILABLE to OCCUPIED.
      const claimed = await tx.bed.updateMany({
        where: { id: body.bedId, status: "AVAILABLE" },
        data: { status: "OCCUPIED" },
      });
      if (claimed.count === 0) {
        throw new ApiError(409, "This bed was just allocated to another patient. Please pick another bed.");
      }

      const created = await tx.admission.create({
        data: {
          patientId: body.patientId,
          doctorId: body.doctorId,
          bedId: body.bedId,
          department: body.department,
          reason: body.reason,
          admittedAt,
          createdById: user.id,
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
          doctor: { select: { id: true, name: true, department: true } },
          bed: { include: { ward: { select: { id: true, name: true, type: true } } } },
        },
      });

      await logAudit(tx, user.id, "ADMISSION_CREATED", "Admission", created.id, {
        uhid: patient.uhid,
        bed: `${bed.ward.name} / ${bed.bedNumber}`,
        doctor: doctor.name,
      });

      return created;
    });

    return json({ admission }, 201);
  });
}
