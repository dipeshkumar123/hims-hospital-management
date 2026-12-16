import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, parseDate, readJson, requireUser } from "@/lib/api";
import { paymentSchema } from "@/lib/validation";
import { recalcBill } from "@/lib/billing";
import { logAudit } from "@/lib/audit";
import { formatINR, round2 } from "@/lib/money";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "BILLING"]);
    const { id } = await ctx.params;
    const body = paymentSchema.parse(await readJson(req));
    const amount = round2(body.amount);
    const paidAt = body.paidAt ? parseDate(body.paidAt, "Payment date") : new Date();

    const bill = await prisma.$transaction(async (tx) => {
      const existing = await tx.bill.findUnique({ where: { id } });
      if (!existing) throw new ApiError(404, "Bill not found.");

      if (existing.balance <= 0) {
        throw new ApiError(409, "This bill is already fully paid.");
      }
      if (amount > existing.balance + 0.001) {
        throw new ApiError(
          422,
          `Payment cannot exceed the outstanding balance of ${formatINR(existing.balance)}.`
        );
      }

      await tx.payment.create({
        data: {
          billId: id,
          amount,
          mode: body.mode,
          reference: body.reference || null,
          paidAt,
          receivedById: user.id,
        },
      });

      await recalcBill(tx, id);
      await logAudit(tx, user.id, "PAYMENT_RECORDED", "Bill", id, {
        billNumber: existing.billNumber,
        amount,
        mode: body.mode,
      });

      return tx.bill.findUniqueOrThrow({
        where: { id },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
          admission: {
            select: {
              id: true,
              status: true,
              admittedAt: true,
              dischargedAt: true,
              bed: { select: { bedNumber: true, ward: { select: { name: true } } } },
              doctor: { select: { name: true } },
            },
          },
          items: { orderBy: { createdAt: "asc" } },
          payments: {
            orderBy: { paidAt: "desc" },
            include: { receivedBy: { select: { name: true } } },
          },
          createdBy: { select: { name: true } },
        },
      });
    });

    return json({ bill }, 201);
  });
}
