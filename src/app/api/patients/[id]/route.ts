import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { patientSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser();
    const { id } = await ctx.params;

    const patient = await prisma.patient.findUnique({
      where: { id },
      include: {
        appointments: {
          include: {
            doctor: { select: { id: true, name: true, department: true } },
            consultation: { select: { id: true } },
          },
          orderBy: { scheduledAt: "desc" },
        },
        admissions: {
          include: {
            doctor: { select: { id: true, name: true, department: true } },
            bed: { include: { ward: { select: { id: true, name: true, type: true } } } },
            discharge: true,
          },
          orderBy: { admittedAt: "desc" },
        },
        bills: {
          orderBy: { createdAt: "desc" },
        },
        consultations: {
          include: {
            doctor: { select: { id: true, name: true, department: true } },
            appointment: { select: { id: true, scheduledAt: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!patient) throw new ApiError(404, "Patient not found.");
    return json({ patient });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "RECEPTION"]);
    const { id } = await ctx.params;
    const body = patientSchema.parse(await readJson(req));

    const existing = await prisma.patient.findUnique({ where: { id } });
    if (!existing) throw new ApiError(404, "Patient not found.");

    const patient = await prisma.$transaction(async (tx) => {
      const updated = await tx.patient.update({
        where: { id },
        data: {
          ...body,
          dateOfBirth: new Date(body.dateOfBirth),
          email: body.email || null,
          bloodGroup: body.bloodGroup || null,
          allergies: body.allergies || null,
        },
      });
      await logAudit(tx, user.id, "PATIENT_UPDATED", "Patient", id, { uhid: updated.uhid });
      return updated;
    });

    return json({ patient });
  });
}
