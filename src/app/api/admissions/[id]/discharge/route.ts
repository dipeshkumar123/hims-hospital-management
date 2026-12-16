import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, parseDate, readJson, requireUser } from "@/lib/api";
import { dischargeSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { formatINR, round2 } from "@/lib/money";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Finalise discharge for an admitted patient.
 * Rules:
 *  - A bill must exist for the admission.
 *  - Discharge is blocked while any linked bill has an outstanding balance.
 *  - Only an ADMIN can override the balance rule, and the override is audited.
 *  - On success the admission is marked DISCHARGED and the bed is released to AVAILABLE.
 */
export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "DOCTOR", "RECEPTION"]);
    const { id } = await ctx.params;
    const body = dischargeSchema.parse(await readJson(req));
    const dischargeAt = body.dischargeAt ? parseDate(body.dischargeAt, "Discharge time") : new Date();

    const result = await prisma.$transaction(async (tx) => {
      const admission = await tx.admission.findUnique({
        where: { id },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true } },
          bed: { include: { ward: { select: { name: true } } } },
          discharge: { select: { id: true } },
          bills: { select: { id: true, billNumber: true, balance: true } },
        },
      });

      if (!admission) throw new ApiError(404, "Admission not found.");
      if (admission.status === "DISCHARGED" || admission.discharge) {
        throw new ApiError(409, "This admission is already discharged.");
      }
      if (dischargeAt.getTime() < admission.admittedAt.getTime()) {
        throw new ApiError(422, "Discharge time cannot be before the admission time.");
      }
      if (admission.bills.length === 0) {
        throw new ApiError(
          409,
          "No bill exists for this admission. Generate the final bill before discharge.",
          { code: "NO_BILL" }
        );
      }

      const totalBalance = round2(
        admission.bills.reduce((sum, bill) => sum + Math.max(0, bill.balance), 0)
      );

      let isOverride = false;
      let overrideReason: string | null = null;

      if (totalBalance > 0) {
        if (!body.override) {
          throw new ApiError(
            409,
            `Discharge blocked: the final bill has an outstanding balance of ${formatINR(totalBalance)}. Settle the bill, or use an Admin override.`,
            { code: "OUTSTANDING_BALANCE", balance: totalBalance }
          );
        }
        if (user.role !== "ADMIN") {
          throw new ApiError(403, "Only an Admin can override an outstanding balance.");
        }
        if (!body.overrideReason || body.overrideReason.trim().length < 5) {
          throw new ApiError(422, "Enter a reason for the Admin override (at least 5 characters).");
        }
        isOverride = true;
        overrideReason = body.overrideReason.trim();
      }

      const discharge = await tx.discharge.create({
        data: {
          admissionId: admission.id,
          dischargeAt,
          diagnosis: body.diagnosis,
          summary: body.summary,
          advice: body.advice || null,
          followUpDate: body.followUpDate ? new Date(body.followUpDate) : null,
          followUpNotes: body.followUpNotes || null,
          finalStatus: "DISCHARGED",
          isOverride,
          overrideReason,
          overrideById: isOverride ? user.id : null,
          createdById: user.id,
        },
      });

      const updatedAdmission = await tx.admission.update({
        where: { id: admission.id },
        data: { status: "DISCHARGED", dischargedAt: dischargeAt },
      });

      const releasedBed = await tx.bed.update({
        where: { id: admission.bedId },
        data: { status: "AVAILABLE" },
      });

      await logAudit(
        tx,
        user.id,
        isOverride ? "DISCHARGE_OVERRIDE" : "DISCHARGE_COMPLETED",
        "Admission",
        admission.id,
        {
          uhid: admission.patient.uhid,
          patient: admission.patient.fullName,
          bed: `${admission.bed.ward.name} / ${admission.bed.bedNumber}`,
          outstandingBalance: totalBalance,
          overrideReason,
        }
      );

      return { discharge, admission: updatedAdmission, bed: releasedBed };
    });

    return json(result, 201);
  });
}
