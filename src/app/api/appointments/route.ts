import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, dayRange, handle, json, parseDate, readJson, requireUser } from "@/lib/api";
import { appointmentCreateSchema } from "@/lib/validation";
import { APPOINTMENT_STATUSES } from "@/lib/constants";
import { logAudit } from "@/lib/audit";

export async function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const sp = new URL(req.url).searchParams;
    const where: Prisma.AppointmentWhereInput = {};

    // Doctors only see their own assigned appointments.
    if (user.role === "DOCTOR") {
      if (!user.doctorId) return json({ appointments: [] });
      where.doctorId = user.doctorId;
    } else {
      const doctorId = sp.get("doctorId");
      if (doctorId) where.doctorId = doctorId;
    }

    const status = sp.get("status");
    if (status && (APPOINTMENT_STATUSES as readonly string[]).includes(status)) {
      where.status = status;
    }

    const patientId = sp.get("patientId");
    if (patientId) where.patientId = patientId;

    const date = sp.get("date");
    const from = sp.get("from");
    const to = sp.get("to");
    if (date) {
      const { start, end } = dayRange(date);
      where.scheduledAt = { gte: start, lte: end };
    } else if (from || to) {
      where.scheduledAt = {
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
      ];
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, department: true } },
        consultation: { select: { id: true } },
      },
      orderBy: { scheduledAt: "asc" },
      take: 500,
    });

    return json({ appointments });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "RECEPTION"]);
    const body = appointmentCreateSchema.parse(await readJson(req));
    const scheduledAt = parseDate(body.scheduledAt, "Appointment time");

    // Small grace window so "now" bookings are not rejected by clock drift.
    if (scheduledAt.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new ApiError(422, "Appointment time cannot be in the past.");
    }

    const appointment = await prisma.$transaction(async (tx) => {
      const [patient, doctor] = await Promise.all([
        tx.patient.findUnique({ where: { id: body.patientId } }),
        tx.doctor.findUnique({ where: { id: body.doctorId } }),
      ]);
      if (!patient) throw new ApiError(404, "Selected patient was not found.");
      if (!doctor) throw new ApiError(404, "Selected doctor was not found.");
      if (!doctor.active) throw new ApiError(409, "Selected doctor is not accepting appointments.");

      // Prevent duplicate booking for the same doctor and time slot.
      const doctorConflict = await tx.appointment.findFirst({
        where: { doctorId: body.doctorId, scheduledAt, status: { not: "CANCELLED" } },
      });
      if (doctorConflict) {
        throw new ApiError(
          409,
          `${doctor.name} already has an appointment at this time slot. Please choose another slot.`
        );
      }

      // Prevent the same patient from being double-booked at the same time.
      const patientConflict = await tx.appointment.findFirst({
        where: { patientId: body.patientId, scheduledAt, status: { not: "CANCELLED" } },
      });
      if (patientConflict) {
        throw new ApiError(409, "This patient already has an appointment at this time.");
      }

      const created = await tx.appointment.create({
        data: {
          patientId: body.patientId,
          doctorId: body.doctorId,
          department: doctor.department,
          scheduledAt,
          reason: body.reason,
          createdById: user.id,
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
          doctor: { select: { id: true, name: true, department: true } },
        },
      });

      await logAudit(tx, user.id, "APPOINTMENT_BOOKED", "Appointment", created.id, {
        uhid: patient.uhid,
        doctor: doctor.name,
        scheduledAt: scheduledAt.toISOString(),
      });

      return created;
    });

    return json({ appointment }, 201);
  });
}
