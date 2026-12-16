import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { appointmentUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  BOOKED: ["CONFIRMED", "CHECKED_IN", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED"],
  CHECKED_IN: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await ctx.params;

    const appointment = await prisma.appointment.findUnique({
      where: { id },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true, gender: true, dateOfBirth: true } },
        doctor: { select: { id: true, name: true, department: true, speciality: true } },
        consultation: true,
        createdBy: { select: { name: true } },
      },
    });

    if (!appointment) throw new ApiError(404, "Appointment not found.");
    if (user.role === "DOCTOR" && appointment.doctorId !== user.doctorId) {
      throw new ApiError(403, "You can only view appointments assigned to you.");
    }

    return json({ appointment });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "RECEPTION"]);
    const { id } = await ctx.params;
    const body = appointmentUpdateSchema.parse(await readJson(req));

    const appointment = await prisma.$transaction(async (tx) => {
      const existing = await tx.appointment.findUnique({ where: { id } });
      if (!existing) throw new ApiError(404, "Appointment not found.");

      if (body.status && body.status !== existing.status) {
        const allowed = ALLOWED_TRANSITIONS[existing.status] ?? [];
        if (!allowed.includes(body.status)) {
          throw new ApiError(
            409,
            `Appointment status cannot change from ${existing.status} to ${body.status}.`
          );
        }
      }

      const updated = await tx.appointment.update({
        where: { id },
        data: {
          status: body.status ?? undefined,
          notes: body.notes === undefined ? undefined : body.notes || null,
        },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
          doctor: { select: { id: true, name: true, department: true } },
          consultation: { select: { id: true } },
        },
      });

      if (body.status && body.status !== existing.status) {
        await logAudit(tx, user.id, "APPOINTMENT_STATUS_CHANGED", "Appointment", id, {
          from: existing.status,
          to: body.status,
        });
      }

      return updated;
    });

    return json({ appointment });
  });
}
