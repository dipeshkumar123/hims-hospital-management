import type { Prisma } from "@prisma/client";
import { computeTotals } from "./money";

/**
 * Recalculate and persist a bill's totals from its items and payments.
 * Must be called inside a transaction after any change to items, payments, discount or tax.
 */
export async function recalcBill(tx: Prisma.TransactionClient, billId: string) {
  const bill = await tx.bill.findUnique({
    where: { id: billId },
    include: { items: true, payments: true },
  });
  if (!bill) return null;

  const paid = bill.payments.reduce((sum, p) => sum + p.amount, 0);
  const totals = computeTotals(bill.items, bill.discountPercent, bill.taxPercent, paid);

  return tx.bill.update({
    where: { id: billId },
    data: totals,
  });
}
