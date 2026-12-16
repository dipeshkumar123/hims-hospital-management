import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { billItemSchema } from "@/lib/validation";
import { recalcBill } from "@/lib/billing";
import { logAudit } from "@/lib/audit";
import { round2 } from "@/lib/money";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const user = await requireUser(["ADMIN", "BILLING", "LAB"]);
    const { id } = await ctx.params;
    const body = billItemSchema.parse(await readJson(req));

    if (user.role === "LAB" && body.category !== "LAB") {
      throw new ApiError(403, "Lab users can only add lab charges.");
    }

    const bill = await prisma.$transaction(async (tx) => {
      const existing = await tx.bill.findUnique({ where: { id } });
      if (!existing) throw new ApiError(404, "Bill not found.");

      await tx.billItem.create({
        data: {
          billId: id,
          category: body.category,
          description: body.description,
          quantity: body.quantity,
          unitPrice: body.unitPrice,
          amount: round2(body.quantity * body.unitPrice),
        },
      });

      await recalcBill(tx, id);
      await logAudit(tx, user.id, "BILL_ITEM_ADDED", "Bill", id, {
        billNumber: existing.billNumber,
        category: body.category,
        description: body.description,
        amount: round2(body.quantity * body.unitPrice),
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
