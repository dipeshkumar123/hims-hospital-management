export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type BillTotals = {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  grandTotal: number;
  paidAmount: number;
  balance: number;
  status: "UNPAID" | "PARTIALLY_PAID" | "PAID";
};

/**
 * Single source of truth for bill maths.
 * All values are rounded to 2 decimals (paise) at every step so totals stay accurate.
 */
export function computeTotals(
  items: { quantity: number; unitPrice: number }[],
  discountPercent: number,
  taxPercent: number,
  paidAmount: number
): BillTotals {
  const subtotal = round2(
    items.reduce((sum, item) => sum + round2(item.quantity * item.unitPrice), 0)
  );
  const discountAmount = round2((subtotal * discountPercent) / 100);
  const taxable = round2(subtotal - discountAmount);
  const taxAmount = round2((taxable * taxPercent) / 100);
  const grandTotal = round2(taxable + taxAmount);
  const paid = round2(paidAmount);
  const balance = round2(Math.max(0, grandTotal - paid));
  const status: BillTotals["status"] =
    paid <= 0 ? "UNPAID" : balance <= 0 ? "PAID" : "PARTIALLY_PAID";

  return { subtotal, discountAmount, taxAmount, grandTotal, paidAmount: paid, balance, status };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
