import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { bedUpdateSchema } from "@/lib/validation";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "NURSE"]);
    const { id } = await ctx.params;
    const body = bedUpdateSchema.parse(await readJson(req));

    const bed = await prisma.$transaction(async (tx) => {
      const existing = await tx.bed.findUnique({ where: { id } });
      if (!existing) throw new ApiError(404, "Bed not found.");

      // Occupied beds are controlled by the admission/discharge flow only.
      if (existing.status === "OCCUPIED") {
        throw new ApiError(
          409,
          "This bed is occupied. Discharge the patient to release the bed."
        );
      }

      // Nurses can only change the housekeeping status, not bed details.
      const changesDetails =
        body.bedNumber !== undefined ||
        body.roomNumber !== undefined ||
        body.type !== undefined ||
        body.dailyRate !== undefined;
      if (user.role === "NURSE" && changesDetails) {
        throw new ApiError(403, "Nurses can only change the bed status.");
      }

      const updated = await tx.bed.update({
        where: { id },
        data: {
          status: body.status ?? undefined,
          bedNumber: body.bedNumber ?? undefined,
          roomNumber: body.roomNumber === undefined ? undefined : body.roomNumber || null,
          type: body.type ?? undefined,
          dailyRate: body.dailyRate ?? undefined,
        },
        include: { ward: { select: { id: true, name: true, type: true } } },
      });

      if (body.status && body.status !== existing.status) {
        await logAudit(tx, user.id, "BED_STATUS_CHANGED", "Bed", id, {
          bedNumber: existing.bedNumber,
          from: existing.status,
          to: body.status,
        });
      }

      return updated;
    });

    return json({ bed });
  });
}
