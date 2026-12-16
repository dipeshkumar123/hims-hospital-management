import { prisma } from "@/lib/prisma";
import { ApiError, handle, json, readJson, requireUser } from "@/lib/api";
import { billUpdateSchema } from "@/lib/validation";
import { recalcBill } from "@/lib/billing";

type Ctx = { params: Promise<{ id: string }> };

const BILL_INCLUDE = {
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
  items: { orderBy: { createdAt: "asc" as const } },
  payments: {
    orderBy: { paidAt: "desc" as const },
    include: { receivedBy: { select: { name: true } } },
  },
  createdBy: { select: { name: true } },
};

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser();
    const { id } = await ctx.params;

    const bill = await prisma.bill.findUnique({ where: { id }, include: BILL_INCLUDE });
    if (!bill) throw new ApiError(404, "Bill not found.");
    return json({ bill });
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    await requireUser(["ADMIN", "BILLING"]);
    const { id } = await ctx.params;
    const body = billUpdateSchema.parse(await readJson(req));

    const bill = await prisma.$transaction(async (tx) => {
      const existing = await tx.bill.findUnique({ where: { id } });
      if (!existing) throw new ApiError(404, "Bill not found.");

      await tx.bill.update({
        where: { id },
        data: {
          discountPercent: body.discountPercent ?? undefined,
          taxPercent: body.taxPercent ?? undefined,
          notes: body.notes === undefined ? undefined : body.notes || null,
        },
      });

      await recalcBill(tx, id);

      return tx.bill.findUniqueOrThrow({ where: { id }, include: BILL_INCLUDE });
    });

    return json({ bill });
  });
}
