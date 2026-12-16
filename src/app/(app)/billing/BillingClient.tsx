"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, Plus, ReceiptIndianRupee, Search } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  LoadingBlock,
  Modal,
  PageHeader,
  Select,
  Table,
  Td,
  Textarea,
  Th,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { PAYMENT_STATUSES, label } from "@/lib/constants";
import { formatCurrency, formatDate, statusTone } from "@/lib/format";
import type { Admission, Bill, Patient } from "@/lib/types";

export default function BillingClient() {
  const user = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const canBill = user.role === "ADMIN" || user.role === "BILLING";

  const [bills, setBills] = useState<Bill[] | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(
    () => searchParams.get("new") === "1" && canBill
  );

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (query.trim()) params.set("q", query.trim());
    try {
      const res = await api<{ bills: Bill[] }>(`/api/bills?${params.toString()}`);
      setBills(res.bills);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [statusFilter, query]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Billing"
        description="Itemised bills, payments and outstanding balances."
        actions={
          canBill ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Bill
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="bill-status">
              Payment status
            </label>
            <Select
              id="bill-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="bill-q">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="bill-q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder="Bill number, patient name or UHID..."
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {!bills && !error ? (
          <LoadingBlock label="Loading bills..." />
        ) : bills && bills.length === 0 ? (
          <EmptyState
            icon={<ReceiptIndianRupee className="h-6 w-6" />}
            title="No bills found"
            description="Create a bill for an OPD visit or an active admission."
            action={
              canBill ? (
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Create Bill
                </Button>
              ) : undefined
            }
          />
        ) : (
          bills && (
            <Table>
              <thead>
                <tr>
                  <Th>Bill No.</Th>
                  <Th>Patient</Th>
                  <Th>Type</Th>
                  <Th>Date</Th>
                  <Th className="text-right">Grand Total</Th>
                  <Th className="text-right">Paid</Th>
                  <Th className="text-right">Balance</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50/60">
                    <Td className="whitespace-nowrap font-mono text-xs font-medium text-slate-800">
                      {bill.billNumber}
                    </Td>
                    <Td>
                      {bill.patient && (
                        <>
                          <Link
                            href={`/patients/${bill.patient.id}`}
                            className="font-medium text-slate-900 hover:text-teal-700"
                          >
                            {bill.patient.fullName}
                          </Link>
                          <p className="text-xs text-slate-500">{bill.patient.uhid}</p>
                        </>
                      )}
                    </Td>
                    <Td>
                      {bill.admission ? (
                        <Badge tone="blue">IPD</Badge>
                      ) : (
                        <Badge tone="gray">OPD</Badge>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap">{formatDate(bill.createdAt)}</Td>
                    <Td className="text-right font-medium">{formatCurrency(bill.grandTotal)}</Td>
                    <Td className="text-right text-emerald-700">{formatCurrency(bill.paidAmount)}</Td>
                    <Td className="text-right font-medium text-rose-700">
                      {formatCurrency(bill.balance)}
                    </Td>
                    <Td>
                      <Badge tone={statusTone(bill.status)}>{label(bill.status)}</Badge>
                    </Td>
                    <Td className="text-right">
                      <Link
                        href={`/billing/${bill.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        )}
      </Card>

      {modalOpen && (
        <CreateBillModal
          onClose={() => {
            setModalOpen(false);
            if (searchParams.get("new")) router.replace("/billing");
          }}
          onCreated={(bill) => {
            setModalOpen(false);
            router.push(`/billing/${bill.id}`);
          }}
        />
      )}
    </div>
  );
}

function CreateBillModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (bill: Bill) => void;
}) {
  const toast = useToast();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientId, setPatientId] = useState("");
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [admissionId, setAdmissionId] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [taxPercent, setTaxPercent] = useState("0");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api<{ patients: Patient[] }>("/api/patients")
      .then((res) => {
        if (!cancelled) setPatients(res.patients);
      })
      .catch((err) => {
        if (!cancelled) setFormError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!patientId) return;
    let cancelled = false;
    api<{ admissions: Admission[] }>(`/api/admissions?patientId=${patientId}&status=ADMITTED`)
      .then((res) => {
        if (cancelled) return;
        setAdmissions(res.admissions);
        setAdmissionId(res.admissions[0]?.id ?? "");
      })
      .catch(() => {
        if (!cancelled) setAdmissions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [patientId]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.uhid.toLowerCase().includes(q) ||
        p.phone.includes(q)
    );
  }, [patients, patientSearch]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ bill: Bill }>("/api/bills", {
        method: "POST",
        body: {
          patientId,
          admissionId: admissionId || "",
          discountPercent: Number(discountPercent),
          taxPercent: Number(taxPercent),
          notes,
        },
      });
      toast.success(`Bill ${res.bill.billNumber} created.`);
      onCreated(res.bill);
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
      title="Create Bill"
      description="Link an active admission for an IPD bill, or leave it unlinked for an OPD bill."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        <Field label="Find patient" htmlFor="bill-patient-search">
          <Input
            id="bill-patient-search"
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder="Search by name, UHID or phone..."
            autoComplete="off"
          />
        </Field>

        <Field label="Patient" htmlFor="bill-patient" error={errors.patientId} required>
          <Select
            id="bill-patient"
            value={patientId}
            onChange={(e) => {
              setPatientId(e.target.value);
              setAdmissionId("");
              setAdmissions([]);
            }}
          >
            <option value="">Select patient</option>
            {filteredPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} · {p.uhid} · {p.phone}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Linked admission (optional)"
          htmlFor="bill-admission"
          error={errors.admissionId}
          hint={
            patientId && admissions.length === 0
              ? "No active admission for this patient — this will be an OPD bill."
              : "Room charges for the days stayed are added automatically for IPD bills."
          }
        >
          <Select
            id="bill-admission"
            value={admissionId}
            onChange={(e) => setAdmissionId(e.target.value)}
            disabled={admissions.length === 0}
          >
            <option value="">No admission (OPD bill)</option>
            {admissions.map((adm) => (
              <option key={adm.id} value={adm.id}>
                {adm.bed.ward.name} / {adm.bed.bedNumber} · admitted {formatDate(adm.admittedAt)}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Discount (%)" htmlFor="bill-discount" error={errors.discountPercent}>
            <Input
              id="bill-discount"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
            />
          </Field>
          <Field label="Tax (%)" htmlFor="bill-tax" error={errors.taxPercent}>
            <Input
              id="bill-tax"
              type="number"
              min={0}
              max={100}
              step="0.5"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Notes (optional)" htmlFor="bill-notes" error={errors.notes}>
          <Textarea
            id="bill-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Insurance claim pending"
          />
        </Field>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Create bill
          </Button>
        </div>
      </form>
    </Modal>
  );
}
