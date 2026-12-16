import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { consultationSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

/** Create or update the consultation for an appointment and mark the visit completed. */
export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "DOCTOR"]);
    const { id } = await ctx.params;
    const body = consultationSchema.parse(await readJson(req));

    const result = await prisma.$transaction(async (tx) => {
      const appointment = await tx.appointment.findUnique({
        where: { id },
        include: { doctor: { select: { name: true } }, patient: { select: { uhid: true } } },
      });
      if (!appointment) throw new ApiError(404, "Appointment not found.");

      if (user.role === "DOCTOR" && appointment.doctorId !== user.doctorId) {
        throw new ApiError(403, "You can only record consultations for your own appointments.");
      }
      if (appointment.status === "CANCELLED") {
        throw new ApiError(409, "A cancelled appointment cannot be consulted.");
      }

      const data = {
        patientId: appointment.patientId,
        doctorId: appointment.doctorId,
        symptoms: body.symptoms,
        diagnosis: body.diagnosis,
        notes: body.notes || null,
        advice: body.advice || null,
        prescription: JSON.stringify(body.prescription ?? []),
        vitals: JSON.stringify(body.vitals ?? {}),
      };

      const consultation = await tx.consultation.upsert({
        where: { appointmentId: id },
        create: { appointmentId: id, ...data },
        update: data,
      });

      const updatedAppointment = await tx.appointment.update({
        where: { id },
        data: { status: "COMPLETED" },
      });

      await logAudit(tx, user.id, "CONSULTATION_SAVED", "Appointment", id, {
        uhid: appointment.patient.uhid,
        doctor: appointment.doctor.name,
        diagnosis: body.diagnosis,
      });

      return { consultation, appointment: updatedAppointment };
    });

    return json(result, 201);
  });
}
