import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, requireUser } from "@/lib/api";
import { recalcBill } from "@/lib/billing";

type Ctx = { params: Promise<{ id: string; itemId: string }> };

export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser(["ADMIN", "BILLING"]);
    const { id, itemId } = await ctx.params;

    const bill = await prisma.$transaction(async (tx) => {
      const item = await tx.billItem.findFirst({ where: { id: itemId, billId: id } });
      if (!item) throw new ApiError(404, "Bill item not found.");

      await tx.billItem.delete({ where: { id: itemId } });
      await recalcBill(tx, id);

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

    return json({ bill });
  });
}
