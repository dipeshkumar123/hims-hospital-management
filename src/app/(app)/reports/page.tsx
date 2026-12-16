"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingBlock,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
  cn,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import {
  ADMISSION_STATUSES,
  APPOINTMENT_STATUSES,
  PAYMENT_STATUSES,
  label,
} from "@/lib/constants";
import { formatCurrency, formatDate, formatDateTime, statusTone } from "@/lib/format";
import type { Admission, Appointment, Bill, Doctor } from "@/lib/types";

type Tab = "appointments" | "admissions" | "billing";

function exportCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell ?? "");
          return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(",")
    )
    .join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const [tab, setTab] = useState<Tab>("appointments");
  const [status, setStatus] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [query, setQuery] = useState("");
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [admissions, setAdmissions] = useState<Admission[] | null>(null);
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api<{ doctors: Doctor[] }>("/api/doctors")
      .then((res) => {
        if (!cancelled) setDoctors(res.doctors);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (query.trim()) params.set("q", query.trim());
    try {
      if (tab === "appointments") {
        if (doctorId) params.set("doctorId", doctorId);
        const res = await api<{ appointments: Appointment[] }>(
          `/api/appointments?${params.toString()}`
        );
        setAppointments(res.appointments);
      } else if (tab === "admissions") {
        const res = await api<{ admissions: Admission[] }>(
          `/api/admissions?${params.toString()}`
        );
        setAdmissions(res.admissions);
      } else {
        const res = await api<{ bills: Bill[] }>(`/api/bills?${params.toString()}`);
        setBills(res.bills);
      }
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [tab, status, doctorId, from, to, query]);

  useEffect(() => {
    load();
  }, [load]);

  const tabs: { key: Tab; label: string }[] = [
    { key: "appointments", label: "Appointments Report" },
    { key: "admissions", label: "Admissions Report" },
    { key: "billing", label: "Billing Report" },
  ];

  function handleExport() {
    if (tab === "appointments" && appointments) {
      exportCsv("appointments-report.csv", [
        ["Date & Time", "UHID", "Patient", "Doctor", "Department", "Reason", "Status"],
        ...appointments.map((a) => [
          formatDateTime(a.scheduledAt),
          a.patient.uhid,
          a.patient.fullName,
          a.doctor.name,
          a.department,
          a.reason,
          label(a.status),
        ]),
      ]);
    } else if (tab === "admissions" && admissions) {
      exportCsv("admissions-report.csv", [
        ["Admitted", "Discharged", "UHID", "Patient", "Doctor", "Ward/Bed", "Reason", "Status"],
        ...admissions.map((a) => [
          formatDateTime(a.admittedAt),
          a.dischargedAt ? formatDateTime(a.dischargedAt) : "",
          a.patient.uhid,
          a.patient.fullName,
          a.doctor.name,
          `${a.bed.ward.name} / ${a.bed.bedNumber}`,
          a.reason,
          label(a.status),
        ]),
      ]);
    } else if (tab === "billing" && bills) {
      exportCsv("billing-report.csv", [
        ["Bill No.", "Date", "UHID", "Patient", "Type", "Grand Total", "Paid", "Balance", "Status"],
        ...bills.map((b) => [
          b.billNumber,
          formatDate(b.createdAt),
          b.patient?.uhid ?? "",
          b.patient?.fullName ?? "",
          b.admission ? "IPD" : "OPD",
          b.grandTotal.toFixed(2),
          b.paidAmount.toFixed(2),
          b.balance.toFixed(2),
          label(b.status),
        ]),
      ]);
    }
  }

  const hasData =
    (tab === "appointments" && (appointments?.length ?? 0) > 0) ||
    (tab === "admissions" && (admissions?.length ?? 0) > 0) ||
    (tab === "billing" && (bills?.length ?? 0) > 0);

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Filter operational lists by date, status and search, then export to CSV."
        actions={
          hasData ? (
            <Button size="sm" variant="secondary" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setTab(t.key);
              setStatus("");
              setDoctorId("");
              setQuery("");
              setError("");
            }}
            className={cn(
              "whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-teal-600 text-teal-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Card className="mb-4">
        <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="rep-from">
              From date
            </label>
            <Input id="rep-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="rep-to">
              To date
            </label>
            <Input id="rep-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="rep-status">
              Status
            </label>
            <Select id="rep-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {tab === "appointments" &&
                APPOINTMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              {tab === "admissions" &&
                ADMISSION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              {tab === "billing" &&
                PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
            </Select>
          </div>
          {tab === "appointments" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="rep-doctor">
                Doctor
              </label>
              <Select
                id="rep-doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
              >
                <option value="">All doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className={tab === "appointments" ? "" : "sm:col-span-2 lg:col-span-3"}>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="rep-q">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="rep-q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder={
                  tab === "billing"
                    ? "Bill no, patient name or UHID..."
                    : "Patient name, UHID, doctor or bed..."
                }
              />
            </div>
          </div>
        </div>
      </Card>

      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {tab === "appointments" && appointments && appointments.length > 0 && (
        <SummaryStrip
          items={APPOINTMENT_STATUSES.map((s) => ({
            label: label(s),
            value: appointments.filter((a) => a.status === s).length,
          })).concat([{ label: "Total", value: appointments.length }])}
        />
      )}
      {tab === "admissions" && admissions && admissions.length > 0 && (
        <SummaryStrip
          items={[
            { label: "Total", value: admissions.length },
            { label: "Admitted", value: admissions.filter((a) => a.status === "ADMITTED").length },
            {
              label: "Discharged",
              value: admissions.filter((a) => a.status === "DISCHARGED").length,
            },
          ]}
        />
      )}
      {tab === "billing" && bills && bills.length > 0 && (
        <SummaryStrip
          items={[
            { label: "Bills", value: bills.length },
            {
              label: "Total Billed",
              value: formatCurrency(bills.reduce((s, b) => s + b.grandTotal, 0)),
            },
            {
              label: "Collected",
              value: formatCurrency(bills.reduce((s, b) => s + b.paidAmount, 0)),
            },
            {
              label: "Outstanding",
              value: formatCurrency(bills.reduce((s, b) => s + b.balance, 0)),
            },
          ]}
        />
      )}

      <Card>
        {tab === "appointments" ? (
          !appointments ? (
            <LoadingBlock label="Loading report..." />
          ) : appointments.length === 0 ? (
            <EmptyState title="No appointments match the filters" description="Adjust the date range or status filter." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Date &amp; Time</Th>
                  <Th>Patient</Th>
                  <Th>Doctor</Th>
                  <Th>Department</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap">{formatDateTime(a.scheduledAt)}</Td>
                    <Td>
                      <p className="font-medium text-slate-900">{a.patient.fullName}</p>
                      <p className="text-xs text-slate-500">{a.patient.uhid}</p>
                    </Td>
                    <Td>{a.doctor.name}</Td>
                    <Td>{a.department}</Td>
                    <Td className="max-w-[200px] truncate">{a.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(a.status)}>{label(a.status)}</Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : tab === "admissions" ? (
          !admissions ? (
            <LoadingBlock label="Loading report..." />
          ) : admissions.length === 0 ? (
            <EmptyState title="No admissions match the filters" description="Adjust the date range or status filter." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Patient</Th>
                  <Th>Doctor</Th>
                  <Th>Ward / Bed</Th>
                  <Th>Admitted</Th>
                  <Th>Discharged</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((a) => (
                  <tr key={a.id}>
                    <Td>
                      <p className="font-medium text-slate-900">{a.patient.fullName}</p>
                      <p className="text-xs text-slate-500">{a.patient.uhid}</p>
                    </Td>
                    <Td>{a.doctor.name}</Td>
                    <Td>
                      {a.bed.ward.name} / {a.bed.bedNumber}
                    </Td>
                    <Td className="whitespace-nowrap text-xs">{formatDateTime(a.admittedAt)}</Td>
                    <Td className="whitespace-nowrap text-xs">
                      {a.dischargedAt ? formatDateTime(a.dischargedAt) : "—"}
                    </Td>
                    <Td className="max-w-[200px] truncate">{a.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(a.status)}>{label(a.status)}</Badge>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        ) : !bills ? (
          <LoadingBlock label="Loading report..." />
        ) : bills.length === 0 ? (
          <EmptyState title="No bills match the filters" description="Adjust the date range or payment status filter." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Bill No.</Th>
                <Th>Date</Th>
                <Th>Patient</Th>
                <Th>Type</Th>
                <Th className="text-right">Grand Total</Th>
                <Th className="text-right">Paid</Th>
                <Th className="text-right">Balance</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.id}>
                  <Td className="whitespace-nowrap font-mono text-xs font-medium">{b.billNumber}</Td>
                  <Td className="whitespace-nowrap">{formatDate(b.createdAt)}</Td>
                  <Td>
                    <p className="font-medium text-slate-900">{b.patient?.fullName}</p>
                    <p className="text-xs text-slate-500">{b.patient?.uhid}</p>
                  </Td>
                  <Td>{b.admission ? "IPD" : "OPD"}</Td>
                  <Td className="text-right">{formatCurrency(b.grandTotal)}</Td>
                  <Td className="text-right text-emerald-700">{formatCurrency(b.paidAmount)}</Td>
                  <Td className="text-right font-medium text-rose-700">{formatCurrency(b.balance)}</Td>
                  <Td>
                    <Badge tone={statusTone(b.status)}>{label(b.status)}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function SummaryStrip({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm"
        >
          <span className="text-slate-500">{item.label}</span>
          <span className="font-semibold text-slate-900">{item.value}</span>
        </div>
      ))}
    </div>
  );
}
