"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  CalendarClock,
  FileText,
  LogOut,
  ReceiptIndianRupee,
  ShieldAlert,
  Stethoscope,
  UserRound,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LinkButton,
  LoadingBlock,
  Modal,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { label } from "@/lib/constants";
import {
  calcAge,
  formatCurrency,
  formatDate,
  formatDateTime,
  statusTone,
  toDateTimeInput,
} from "@/lib/format";
import type { AdmissionDetail, Bill } from "@/lib/types";

export default function AdmissionDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const user = useSession();
  const toast = useToast();

  const [admission, setAdmission] = useState<AdmissionDetail | null>(null);
  const [error, setError] = useState("");
  const [dischargeOpen, setDischargeOpen] = useState(false);
  const [creatingBill, setCreatingBill] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ admission: AdmissionDetail }>(`/api/admissions/${params.id}`);
      setAdmission(res.admission);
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
          href="/admissions"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to admissions
        </Link>
      </div>
    );
  }
  if (!admission) return <LoadingBlock label="Loading admission..." />;

  const canBill = user.role === "ADMIN" || user.role === "BILLING";
  const canDischarge = ["ADMIN", "DOCTOR", "RECEPTION"].includes(user.role);
  const isAdmin = user.role === "ADMIN";
  const isAdmitted = admission.status === "ADMITTED";
  const totalBalance = admission.bills.reduce((sum, b) => sum + Math.max(0, b.balance), 0);

  async function createBill() {
    if (!admission) return;
    setCreatingBill(true);
    try {
      const res = await api<{ bill: Bill }>("/api/bills", {
        method: "POST",
        body: {
          patientId: admission.patientId,
          admissionId: admission.id,
          discountPercent: 0,
          taxPercent: 0,
        },
      });
      toast.success(`Bill ${res.bill.billNumber} created with room charges.`);
      router.push(`/billing/${res.bill.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setCreatingBill(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/admissions"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to admissions
        </Link>
      </div>

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {admission.patient.fullName}
              </h1>
              <Badge tone={statusTone(admission.status)}>{label(admission.status)}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              <Link
                href={`/patients/${admission.patient.id}`}
                className="font-mono text-teal-700 hover:underline"
              >
                {admission.patient.uhid}
              </Link>{" "}
              · {admission.patient.dateOfBirth ? calcAge(admission.patient.dateOfBirth) : "—"} yrs ·{" "}
              {label(admission.patient.gender)}
              {admission.patient.bloodGroup ? ` · ${admission.patient.bloodGroup}` : ""}
            </p>
          </div>
          {isAdmitted && (
            <div className="flex flex-wrap gap-2">
              {canBill && admission.bills.length === 0 && (
                <Button size="sm" variant="secondary" onClick={createBill} loading={creatingBill}>
                  <ReceiptIndianRupee className="h-3.5 w-3.5" />
                  Create Bill
                </Button>
              )}
              {canDischarge && (
                <Button size="sm" onClick={() => setDischargeOpen(true)}>
                  <LogOut className="h-3.5 w-3.5" />
                  Initiate Discharge
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Admitted</p>
              <p className="font-medium text-slate-800">{formatDateTime(admission.admittedAt)}</p>
              {admission.dischargedAt && (
                <p className="text-xs text-slate-500">
                  Discharged: {formatDateTime(admission.dischargedAt)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Attending doctor</p>
              <p className="font-medium text-slate-800">{admission.doctor.name}</p>
              <p className="text-xs text-slate-500">{admission.department}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <BedDouble className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Ward / Bed</p>
              <p className="font-medium text-slate-800">
                {admission.bed.ward.name} / {admission.bed.bedNumber}
              </p>
              <p className="text-xs text-slate-500">
                {formatCurrency(admission.bed.dailyRate)} per day
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Reason for admission</p>
              <p className="font-medium text-slate-800">{admission.reason}</p>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Billing</h2>
                <p className="text-xs text-slate-500">
                  Final bill and outstanding balance for this admission
                </p>
              </div>
              {admission.bills.length > 0 && (
                <Badge tone={totalBalance > 0 ? "red" : "green"}>
                  {totalBalance > 0 ? `Outstanding ${formatCurrency(totalBalance)}` : "No dues"}
                </Badge>
              )}
            </div>

            {admission.bills.length === 0 ? (
              <EmptyState
                icon={<ReceiptIndianRupee className="h-6 w-6" />}
                title="No bill generated yet"
                description="Create the bill to add room and treatment charges. A bill is required before discharge."
                action={
                  canBill ? (
                    <Button size="sm" onClick={createBill} loading={creatingBill}>
                      <ReceiptIndianRupee className="h-3.5 w-3.5" />
                      Create Bill
                    </Button>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Billing team or Admin can create the bill.
                    </p>
                  )
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {admission.bills.map((bill) => (
                  <div key={bill.id} className="p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/billing/${bill.id}`}
                          className="font-mono text-sm font-semibold text-teal-700 hover:underline"
                        >
                          {bill.billNumber}
                        </Link>
                        <Badge tone={statusTone(bill.status)}>{label(bill.status)}</Badge>
                      </div>
                      <LinkButton href={`/billing/${bill.id}`} variant="secondary" size="sm">
                        <FileText className="h-3.5 w-3.5" />
                        Open bill
                      </LinkButton>
                    </div>

                    {bill.items && bill.items.length > 0 && (
                      <div className="mb-3 overflow-hidden rounded-lg border border-slate-200">
                        <Table>
                          <thead>
                            <tr>
                              <Th>Charge</Th>
                              <Th className="text-right">Qty</Th>
                              <Th className="text-right">Rate</Th>
                              <Th className="text-right">Amount</Th>
                            </tr>
                          </thead>
                          <tbody>
                            {bill.items.map((item) => (
                              <tr key={item.id}>
                                <Td>
                                  <span className="font-medium text-slate-800">
                                    {label(item.category)}
                                  </span>{" "}
                                  — {item.description}
                                </Td>
                                <Td className="text-right">{item.quantity}</Td>
                                <Td className="text-right">{formatCurrency(item.unitPrice)}</Td>
                                <Td className="text-right font-medium">
                                  {formatCurrency(item.amount)}
                                </Td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      </div>
                    )}

                    <dl className="ml-auto max-w-xs space-y-1 text-sm">
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Subtotal</dt>
                        <dd>{formatCurrency(bill.subtotal)}</dd>
                      </div>
                      {bill.discountAmount > 0 && (
                        <div className="flex justify-between">
                          <dt className="text-slate-500">Discount ({bill.discountPercent}%)</dt>
                          <dd className="text-emerald-700">− {formatCurrency(bill.discountAmount)}</dd>
                        </div>
                      )}
                      {bill.taxAmount > 0 && (
                        <div className="flex justify-between">
                          <dt className="text-slate-500">Tax ({bill.taxPercent}%)</dt>
                          <dd>+ {formatCurrency(bill.taxAmount)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900">
                        <dt>Grand Total</dt>
                        <dd>{formatCurrency(bill.grandTotal)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Paid</dt>
                        <dd className="text-emerald-700">{formatCurrency(bill.paidAmount)}</dd>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <dt className={bill.balance > 0 ? "text-rose-700" : "text-emerald-700"}>
                          Balance
                        </dt>
                        <dd className={bill.balance > 0 ? "text-rose-700" : "text-emerald-700"}>
                          {formatCurrency(bill.balance)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {admission.discharge && (
            <Card className="print-area">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Discharge Summary</h2>
                  <p className="text-xs text-slate-500">
                    Discharged on {formatDateTime(admission.discharge.dischargeAt)}
                  </p>
                </div>
                <Badge tone="green">{label(admission.discharge.finalStatus)}</Badge>
              </div>
              <div className="space-y-4 p-5 text-sm">
                {admission.discharge.isOverride && (
                  <Alert tone="warning">
                    <p className="font-semibold">Admin override used for outstanding balance</p>
                    <p className="mt-0.5">
                      Reason: {admission.discharge.overrideReason}
                      {admission.discharge.overrideBy
                        ? ` — approved by ${admission.discharge.overrideBy.name}`
                        : ""}
                    </p>
                  </Alert>
                )}
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Final diagnosis
                  </p>
                  <p className="mt-1 font-medium text-slate-900">{admission.discharge.diagnosis}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Summary
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-slate-700">
                    {admission.discharge.summary}
                  </p>
                </div>
                {admission.discharge.advice && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Advice
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-700">
                      {admission.discharge.advice}
                    </p>
                  </div>
                )}
                {(admission.discharge.followUpDate || admission.discharge.followUpNotes) && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Follow-up
                    </p>
                    <p className="mt-1 text-slate-700">
                      {admission.discharge.followUpDate
                        ? formatDate(admission.discharge.followUpDate)
                        : "As needed"}
                      {admission.discharge.followUpNotes
                        ? ` — ${admission.discharge.followUpNotes}`
                        : ""}
                    </p>
                  </div>
                )}
                <p className="text-xs text-slate-500">
                  Prepared by {admission.discharge.createdBy?.name ?? "—"}
                </p>
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Discharge status</h2>
            {admission.discharge ? (
              <div className="mt-3 space-y-2 text-sm text-slate-600">
                <p className="flex items-center gap-2 text-emerald-700">
                  <LogOut className="h-4 w-4" />
                  Patient discharged
                </p>
                <p>Bed {admission.bed.bedNumber} was released to Available.</p>
                <p className="text-xs text-slate-500">
                  Discharged at {formatDateTime(admission.discharge.dischargeAt)}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-slate-600">
                <p>
                  Discharge requires a bill with zero outstanding balance. An Admin can override
                  with a recorded reason.
                </p>
                {totalBalance > 0 && (
                  <Alert tone="warning">
                    Outstanding balance: <strong>{formatCurrency(totalBalance)}</strong>
                  </Alert>
                )}
                {canDischarge ? (
                  <Button size="sm" className="w-full" onClick={() => setDischargeOpen(true)}>
                    <LogOut className="h-3.5 w-3.5" />
                    Initiate Discharge
                  </Button>
                ) : (
                  <p className="text-xs text-slate-500">
                    Doctor, Reception or Admin can initiate discharge.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Patient alerts</h2>
            <div className="mt-3 space-y-2 text-sm">
              <p>
                <span className="text-slate-500">Allergies:</span>{" "}
                <span className="font-medium text-slate-800">
                  {admission.patient.allergies || "None recorded"}
                </span>
              </p>
              <p>
                <span className="text-slate-500">Phone:</span>{" "}
                <span className="font-medium text-slate-800">{admission.patient.phone}</span>
              </p>
              <Link
                href={`/patients/${admission.patient.id}`}
                className="inline-block text-xs font-medium text-teal-700 hover:underline"
              >
                View full patient profile →
              </Link>
            </div>
          </Card>
        </div>
      </div>

      {dischargeOpen && (
        <DischargeModal
          admission={admission}
          isAdmin={isAdmin}
          onClose={() => setDischargeOpen(false)}
          onDischarged={(bedNumber) => {
            toast.success(`Patient discharged. Bed ${bedNumber} is now Available.`);
            setDischargeOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function DischargeModal({
  admission,
  isAdmin,
  onClose,
  onDischarged,
}: {
  admission: AdmissionDetail;
  isAdmin: boolean;
  onClose: () => void;
  onDischarged: (bedNumber: string) => void;
}) {
  const [dischargeAt, setDischargeAt] = useState(toDateTimeInput());
  const [diagnosis, setDiagnosis] = useState("");
  const [summary, setSummary] = useState("");
  const [advice, setAdvice] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [override, setOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const totalBalance = admission.bills.reduce((sum, b) => sum + Math.max(0, b.balance), 0);
  const hasBill = admission.bills.length > 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      await api(`/api/admissions/${admission.id}/discharge`, {
        method: "POST",
        body: {
          dischargeAt: new Date(dischargeAt).toISOString(),
          diagnosis,
          summary,
          advice,
          followUpDate: followUpDate || "",
          followUpNotes,
          override: totalBalance > 0 ? override : false,
          overrideReason: totalBalance > 0 && override ? overrideReason : "",
        },
      });
      onDischarged(admission.bed.bedNumber);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Initiate Discharge"
      description={`${admission.patient.fullName} · ${admission.patient.uhid} · Bed ${admission.bed.bedNumber}`}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        {!hasBill ? (
          <Alert tone="warning">
            No bill exists for this admission. Generate the final bill before discharge.
          </Alert>
        ) : totalBalance > 0 ? (
          <Alert tone="warning">
            <p className="font-semibold">Outstanding balance: {formatCurrency(totalBalance)}</p>
            <p className="mt-0.5">
              Discharge is blocked while the bill has dues. Settle the bill, or use the Admin
              override below.
            </p>
          </Alert>
        ) : (
          <Alert tone="success">
            Final bill is fully settled. No outstanding balance.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discharge date & time" htmlFor="dis-datetime" error={errors.dischargeAt} required>
            <Input
              id="dis-datetime"
              type="datetime-local"
              value={dischargeAt}
              onChange={(e) => setDischargeAt(e.target.value)}
            />
          </Field>
          <Field label="Follow-up date (optional)" htmlFor="dis-followup" error={errors.followUpDate}>
            <Input
              id="dis-followup"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Final diagnosis" htmlFor="dis-diagnosis" error={errors.diagnosis} required>
          <Input
            id="dis-diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="e.g. Community-acquired pneumonia — resolved"
          />
        </Field>

        <Field label="Discharge summary" htmlFor="dis-summary" error={errors.summary} required>
          <Textarea
            id="dis-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Course in hospital, treatment given, condition at discharge..."
          />
        </Field>

        <Field label="Advice on discharge" htmlFor="dis-advice" error={errors.advice}>
          <Textarea
            id="dis-advice"
            value={advice}
            onChange={(e) => setAdvice(e.target.value)}
            placeholder="Medicines, diet, activity, precautions..."
          />
        </Field>

        <Field label="Follow-up notes (optional)" htmlFor="dis-followup-notes">
          <Input
            id="dis-followup-notes"
            value={followUpNotes}
            onChange={(e) => setFollowUpNotes(e.target.value)}
            placeholder="e.g. Review in OPD after 1 week"
          />
        </Field>

        {totalBalance > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
            {isAdmin ? (
              <>
                <label className="flex items-start gap-2 text-sm font-medium text-amber-900">
                  <input
                    type="checkbox"
                    checked={override}
                    onChange={(e) => setOverride(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
                  />
                  Override outstanding balance (Admin only — this is recorded in the audit log)
                </label>
                {override && (
                  <div className="mt-3">
                    <Field
                      label="Override reason"
                      htmlFor="dis-override-reason"
                      error={errors.overrideReason}
                      required
                    >
                      <Textarea
                        id="dis-override-reason"
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="Why is discharge allowed with pending dues?"
                      />
                    </Field>
                  </div>
                )}
              </>
            ) : (
              <p className="flex items-start gap-2 text-sm text-amber-900">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                Only an Admin can override an outstanding balance. Ask the billing team to record
                the payment, or contact an Admin.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={!hasBill || (totalBalance > 0 && (!isAdmin || !override))}
          >
            <LogOut className="h-3.5 w-3.5" />
            Finalise discharge
          </Button>
        </div>
      </form>
    </Modal>
  );
}
