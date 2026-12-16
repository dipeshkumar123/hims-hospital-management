"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CreditCard,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Save,
  Trash2,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Select,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { BILL_CATEGORIES, PAYMENT_MODES, label } from "@/lib/constants";
import { formatCurrency, formatDateTime, statusTone } from "@/lib/format";
import type { Bill, BillItem } from "@/lib/types";

export default function BillDetailPage() {
  const params = useParams<{ id: string }>();
  const user = useSession();
  const toast = useToast();

  const [bill, setBill] = useState<Bill | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState<BillItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ bill: Bill }>(`/api/bills/${params.id}`);
      setBill(res.bill);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [params.id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div>
        <Alert tone="error">{error}</Alert>
        <Link
          href="/billing"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to billing
        </Link>
      </div>
    );
  }
  if (!bill) return <LoadingBlock label="Loading bill..." />;

  const canBill = user.role === "ADMIN" || user.role === "BILLING";
  const canAddLab = user.role === "LAB";
  const canAddItems = canBill || canAddLab;
  const items = bill.items ?? [];
  const payments = bill.payments ?? [];

  async function removeItem() {
    if (!removing) return;
    setBusy(true);
    try {
      const res = await api<{ bill: Bill }>(`/api/bills/${bill!.id}/items/${removing.id}`, {
        method: "DELETE",
      });
      setBill(res.bill);
      toast.success("Charge removed and totals recalculated.");
      setRemoving(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="no-print mb-4 flex items-center justify-between gap-2">
        <Link
          href="/billing"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to billing
        </Link>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" />
          Print bill
        </Button>
      </div>

      <Card className="print-area mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-semibold tracking-tight text-slate-900">
                {bill.billNumber}
              </h1>
              <Badge tone={statusTone(bill.status)}>{label(bill.status)}</Badge>
              <Badge tone={bill.admission ? "blue" : "gray"}>
                {bill.admission ? "IPD Bill" : "OPD Bill"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Created {formatDateTime(bill.createdAt)}
              {bill.createdBy ? ` by ${bill.createdBy.name}` : ""}
            </p>
          </div>
          <div className="text-sm sm:text-right">
            {bill.patient && (
              <>
                <Link
                  href={`/patients/${bill.patient.id}`}
                  className="font-semibold text-slate-900 hover:text-teal-700"
                >
                  {bill.patient.fullName}
                </Link>
                <p className="text-xs text-slate-500">
                  {bill.patient.uhid}
                  {bill.patient.phone ? ` · ${bill.patient.phone}` : ""}
                </p>
              </>
            )}
            {bill.admission && (
              <Link
                href={`/admissions/${bill.admission.id}`}
                className="mt-1 inline-block text-xs font-medium text-teal-700 hover:underline"
              >
                Admission: {bill.admission.bed?.ward.name} / {bill.admission.bed?.bedNumber} →
              </Link>
            )}
          </div>
        </div>
        {bill.notes && (
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Note: {bill.notes}
          </p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Bill Items</h2>
                <p className="text-xs text-slate-500">Consultation, room, procedure, lab, pharmacy and other charges</p>
              </div>
              <Badge tone="gray">{items.length} item(s)</Badge>
            </div>

            {items.length === 0 ? (
              <EmptyState
                icon={<ReceiptIndianRupee className="h-6 w-6" />}
                title="No charges added yet"
                description="Add the first charge line below to calculate totals."
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Category</Th>
                    <Th>Description</Th>
                    <Th className="text-right">Qty</Th>
                    <Th className="text-right">Unit Price</Th>
                    <Th className="text-right">Amount</Th>
                    {canBill && <Th className="text-right">Remove</Th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      <Td>
                        <Badge tone="teal">{label(item.category)}</Badge>
                      </Td>
                      <Td className="text-slate-800">{item.description}</Td>
                      <Td className="text-right">{item.quantity}</Td>
                      <Td className="text-right">{formatCurrency(item.unitPrice)}</Td>
                      <Td className="text-right font-medium text-slate-900">
                        {formatCurrency(item.amount)}
                      </Td>
                      {canBill && (
                        <Td className="text-right">
                          <button
                            type="button"
                            onClick={() => setRemoving(item)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label={`Remove ${item.description}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </Td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}

            {canAddItems && (
              <div className="no-print border-t border-slate-200 bg-slate-50/60 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-800">Add charge</p>
                <AddItemForm
                  billId={bill.id}
                  canBill={canBill}
                  onAdded={(updated) => {
                    setBill(updated);
                    toast.success("Charge added and totals recalculated.");
                  }}
                />
              </div>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Payments</h2>
                <p className="text-xs text-slate-500">Payment history for this bill</p>
              </div>
              <Badge tone={bill.balance <= 0 ? "green" : "amber"}>
                {bill.balance <= 0 ? "Fully paid" : `Balance ${formatCurrency(bill.balance)}`}
              </Badge>
            </div>

            {payments.length === 0 ? (
              <EmptyState
                icon={<CreditCard className="h-6 w-6" />}
                title="No payments recorded"
                description="Record a payment to reduce the outstanding balance."
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Mode</Th>
                    <Th>Reference</Th>
                    <Th>Received by</Th>
                    <Th className="text-right">Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <Td className="whitespace-nowrap">{formatDateTime(p.paidAt)}</Td>
                      <Td>
                        <Badge tone="blue">{label(p.mode)}</Badge>
                      </Td>
                      <Td className="font-mono text-xs">{p.reference || "—"}</Td>
                      <Td>{p.receivedBy?.name ?? "—"}</Td>
                      <Td className="text-right font-medium text-emerald-700">
                        {formatCurrency(p.amount)}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}

            {canBill && bill.balance > 0 && (
              <div className="no-print border-t border-slate-200 bg-slate-50/60 p-4">
                <p className="mb-3 text-sm font-semibold text-slate-800">Record payment</p>
                <RecordPaymentForm
                  key={bill.balance}
                  billId={bill.id}
                  balance={bill.balance}
                  onPaid={(updated) => {
                    setBill(updated);
                    toast.success(
                      updated.balance <= 0
                        ? "Payment recorded. Bill is now fully paid."
                        : `Payment recorded. Balance: ${formatCurrency(updated.balance)}.`
                    );
                  }}
                />
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="print-area p-5">
            <h2 className="text-sm font-semibold text-slate-900">Bill Summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal</dt>
                <dd className="font-medium text-slate-800">{formatCurrency(bill.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Discount ({bill.discountPercent}%)</dt>
                <dd className="text-emerald-700">− {formatCurrency(bill.discountAmount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Taxable amount</dt>
                <dd className="text-slate-800">
                  {formatCurrency(bill.subtotal - bill.discountAmount)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Tax ({bill.taxPercent}%)</dt>
                <dd className="text-slate-800">+ {formatCurrency(bill.taxAmount)}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-semibold text-slate-900">
                <dt>Grand Total</dt>
                <dd>{formatCurrency(bill.grandTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Amount paid</dt>
                <dd className="font-medium text-emerald-700">{formatCurrency(bill.paidAmount)}</dd>
              </div>
              <div
                className={`flex justify-between rounded-lg px-3 py-2 text-base font-semibold ${
                  bill.balance > 0 ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"
                }`}
              >
                <dt>Outstanding Balance</dt>
                <dd>{formatCurrency(bill.balance)}</dd>
              </div>
            </dl>
          </Card>

          {canBill && (
            <Card className="no-print p-5">
              <h2 className="text-sm font-semibold text-slate-900">Discount &amp; Tax</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Totals are recalculated automatically on save.
              </p>
              <DiscountTaxForm
                key={`${bill.discountPercent}-${bill.taxPercent}`}
                bill={bill}
                onSaved={(updated) => {
                  setBill(updated);
                  toast.success("Bill totals recalculated.");
                }}
              />
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={!!removing}
        title="Remove charge?"
        message={
          removing
            ? `Remove "${removing.description}" (${formatCurrency(removing.amount)}) from this bill? Totals will be recalculated.`
            : ""
        }
        confirmLabel="Remove charge"
        tone="danger"
        loading={busy}
        onClose={() => setRemoving(null)}
        onConfirm={removeItem}
      />
    </div>
  );
}

function AddItemForm({
  billId,
  canBill,
  onAdded,
}: {
  billId: string;
  canBill: boolean;
  onAdded: (bill: Bill) => void;
}) {
  const [category, setCategory] = useState(canBill ? "CONSULTATION" : "LAB");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const categories = canBill ? BILL_CATEGORIES : (["LAB"] as const);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ bill: Bill }>(`/api/bills/${billId}/items`, {
        method: "POST",
        body: {
          category,
          description,
          quantity: Number(quantity),
          unitPrice: Number(unitPrice),
        },
      });
      onAdded(res.bill);
      setDescription("");
      setQuantity("1");
      setUnitPrice("");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <Field label="Category" htmlFor="item-category" error={errors.category}>
            <Select
              id="item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-5">
          <Field label="Description" htmlFor="item-description" error={errors.description}>
            <Input
              id="item-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. CBC + Chest X-ray"
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Qty" htmlFor="item-qty" error={errors.quantity}>
            <Input
              id="item-qty"
              type="number"
              min={0.5}
              step="0.5"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Unit price (₹)" htmlFor="item-price" error={errors.unitPrice}>
            <Input
              id="item-price"
              type="number"
              min={0}
              step="1"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              placeholder="0"
            />
          </Field>
        </div>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="sm" loading={saving}>
          <Plus className="h-3.5 w-3.5" />
          Add charge
        </Button>
      </div>
    </form>
  );
}

function RecordPaymentForm({
  billId,
  balance,
  onPaid,
}: {
  billId: string;
  balance: number;
  onPaid: (bill: Bill) => void;
}) {
  const [amount, setAmount] = useState(String(balance));
  const [mode, setMode] = useState("CASH");
  const [reference, setReference] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ bill: Bill }>(`/api/bills/${billId}/payments`, {
        method: "POST",
        body: { amount: Number(amount), mode, reference },
      });
      onPaid(res.bill);
      setReference("");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <Field label="Amount (₹)" htmlFor="pay-amount" error={errors.amount}>
            <Input
              id="pay-amount"
              type="number"
              min={0.01}
              max={balance}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </div>
        <div className="sm:col-span-3">
          <Field label="Mode" htmlFor="pay-mode" error={errors.mode}>
            <Select id="pay-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {label(m)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-6">
          <Field label="Reference (optional)" htmlFor="pay-ref" error={errors.reference}>
            <Input
              id="pay-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. UPI transaction ID / receipt number"
            />
          </Field>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Payment cannot exceed the outstanding balance of {formatCurrency(balance)}.
        </p>
        <Button type="submit" size="sm" loading={saving}>
          <CreditCard className="h-3.5 w-3.5" />
          Record payment
        </Button>
      </div>
    </form>
  );
}

function DiscountTaxForm({
  bill,
  onSaved,
}: {
  bill: Bill;
  onSaved: (bill: Bill) => void;
}) {
  const [discount, setDiscount] = useState(String(bill.discountPercent));
  const [tax, setTax] = useState(String(bill.taxPercent));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ bill: Bill }>(`/api/bills/${bill.id}`, {
        method: "PATCH",
        body: { discountPercent: Number(discount), taxPercent: Number(tax) },
      });
      onSaved(res.bill);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-3" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Discount (%)" htmlFor="edit-discount" error={errors.discountPercent}>
          <Input
            id="edit-discount"
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={discount}
            onChange={(e) => setDiscount(e.target.value)}
          />
        </Field>
        <Field label="Tax (%)" htmlFor="edit-tax" error={errors.taxPercent}>
          <Input
            id="edit-tax"
            type="number"
            min={0}
            max={100}
            step="0.5"
            value={tax}
            onChange={(e) => setTax(e.target.value)}
          />
        </Field>
      </div>
      <Button type="submit" size="sm" variant="secondary" loading={saving} className="w-full">
        <Save className="h-3.5 w-3.5" />
        Save &amp; recalculate
      </Button>
    </form>
  );
}
