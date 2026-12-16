"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  ClipboardPlus,
  Droplet,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LinkButton,
  LoadingBlock,
  Modal,
  Table,
  Td,
  Th,
  cn,
} from "@/components/ui";
import { PatientForm, type PatientFormValues } from "@/components/PatientForm";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage } from "@/lib/client";
import { label } from "@/lib/constants";
import {
  calcAge,
  formatCurrency,
  formatDate,
  formatDateTime,
  parseJsonArray,
  statusTone,
} from "@/lib/format";
import type { PatientDetail, PrescriptionItem } from "@/lib/types";

type Tab = "appointments" | "admissions" | "bills" | "consultations";

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>();
  const user = useSession();
  const toast = useToast();
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("appointments");
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ patient: PatientDetail }>(`/api/patients/${params.id}`);
      setPatient(res.patient);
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
        <div className="mt-4">
          <LinkButton href="/patients" variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to patients
          </LinkButton>
        </div>
      </div>
    );
  }
  if (!patient) return <LoadingBlock label="Loading patient record..." />;

  const canEdit = user.role === "ADMIN" || user.role === "RECEPTION";
  const canAdmit = ["ADMIN", "RECEPTION", "DOCTOR"].includes(user.role);

  async function handleUpdate(values: PatientFormValues) {
    const res = await api<{ patient: PatientDetail }>(`/api/patients/${patient!.id}`, {
      method: "PATCH",
      body: values,
    });
    setPatient((prev) => (prev ? { ...prev, ...res.patient } : prev));
    setEditOpen(false);
    toast.success("Patient details updated.");
    load();
  }

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "appointments", label: "Appointments", count: patient.appointments.length },
    { key: "admissions", label: "Admissions", count: patient.admissions.length },
    { key: "bills", label: "Bills", count: patient.bills.length },
    { key: "consultations", label: "Consultations", count: patient.consultations.length },
  ];

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to patients
        </Link>
      </div>

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
              <UserRound className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {patient.fullName}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <Badge tone="teal" className="font-mono">
                  {patient.uhid}
                </Badge>
                <Badge tone="gray">{calcAge(patient.dateOfBirth)} years</Badge>
                <Badge tone="gray">{label(patient.gender)}</Badge>
                {patient.bloodGroup && (
                  <Badge tone="red">
                    <Droplet className="h-3 w-3" />
                    {patient.bloodGroup}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit details
              </Button>
            )}
            {canEdit && (
              <LinkButton href={`/appointments?book=1&patientId=${patient.id}`} size="sm">
                <CalendarPlus className="h-3.5 w-3.5" />
                Book Appointment
              </LinkButton>
            )}
            {canAdmit && (
              <LinkButton href={`/admissions?new=1&patientId=${patient.id}`} variant="secondary" size="sm">
                <ClipboardPlus className="h-3.5 w-3.5" />
                Admit Patient
              </LinkButton>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-2.5">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Phone</p>
              <p className="font-medium text-slate-800">{patient.phone}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Email</p>
              <p className="font-medium text-slate-800">{patient.email || "—"}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Address</p>
              <p className="font-medium text-slate-800">{patient.address}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Emergency contact</p>
              <p className="font-medium text-slate-800">
                {patient.emergencyContactName} · {patient.emergencyContactPhone}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Known allergies</p>
              <p className="font-medium text-slate-800">{patient.allergies || "None recorded"}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Date of birth</p>
              <p className="font-medium text-slate-800">{formatDate(patient.dateOfBirth)}</p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-3 pt-3">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "whitespace-nowrap rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.key
                  ? "border-teal-600 text-teal-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              )}
            >
              {t.label}
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 py-0.5 text-[11px]",
                  tab === t.key ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-500"
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {tab === "appointments" && (
          patient.appointments.length === 0 ? (
            <EmptyState title="No appointments yet" description="Book an OPD appointment for this patient." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Date &amp; Time</Th>
                  <Th>Doctor</Th>
                  <Th>Department</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {patient.appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <Td className="whitespace-nowrap">{formatDateTime(a.scheduledAt)}</Td>
                    <Td>{a.doctor.name}</Td>
                    <Td>{a.department}</Td>
                    <Td className="max-w-[220px] truncate">{a.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(a.status)}>{label(a.status)}</Badge>
                    </Td>
                    <Td className="text-right">
                      <Link
                        href={`/appointments/${a.id}`}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        )}

        {tab === "admissions" && (
          patient.admissions.length === 0 ? (
            <EmptyState title="No admissions yet" description="Admit this patient from the Admissions page." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Admitted</Th>
                  <Th>Ward / Bed</Th>
                  <Th>Doctor</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {patient.admissions.map((adm) => (
                  <tr key={adm.id} className="hover:bg-slate-50/60">
                    <Td className="whitespace-nowrap">{formatDateTime(adm.admittedAt)}</Td>
                    <Td>
                      {adm.bed.ward.name} / {adm.bed.bedNumber}
                    </Td>
                    <Td>{adm.doctor.name}</Td>
                    <Td className="max-w-[220px] truncate">{adm.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(adm.status)}>{label(adm.status)}</Badge>
                    </Td>
                    <Td className="text-right">
                      <Link
                        href={`/admissions/${adm.id}`}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        )}

        {tab === "bills" && (
          patient.bills.length === 0 ? (
            <EmptyState title="No bills yet" description="Bills for OPD visits and admissions will appear here." />
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Bill No.</Th>
                  <Th>Date</Th>
                  <Th>Type</Th>
                  <Th className="text-right">Grand Total</Th>
                  <Th className="text-right">Balance</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {patient.bills.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <Td className="font-mono text-xs font-medium">{b.billNumber}</Td>
                    <Td className="whitespace-nowrap">{formatDate(b.createdAt)}</Td>
                    <Td>{b.admissionId ? "IPD" : "OPD"}</Td>
                    <Td className="text-right">{formatCurrency(b.grandTotal)}</Td>
                    <Td className="text-right font-medium">{formatCurrency(b.balance)}</Td>
                    <Td>
                      <Badge tone={statusTone(b.status)}>{label(b.status)}</Badge>
                    </Td>
                    <Td className="text-right">
                      <Link
                        href={`/billing/${b.id}`}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        View
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        )}

        {tab === "consultations" && (
          patient.consultations.length === 0 ? (
            <EmptyState title="No consultations yet" description="Consultation notes from doctor visits will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {patient.consultations.map((c) => {
                const rx = parseJsonArray<PrescriptionItem>(c.prescription);
                return (
                  <div key={c.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{c.diagnosis}</p>
                        <p className="text-xs text-slate-500">
                          {c.doctor?.name} · {formatDateTime(c.createdAt)}
                        </p>
                      </div>
                      {c.appointment && (
                        <Link
                          href={`/appointments/${c.appointment.id}`}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800"
                        >
                          View visit
                        </Link>
                      )}
                    </div>
                    <div className="mt-2 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                      <p>
                        <span className="font-medium text-slate-700">Symptoms:</span> {c.symptoms}
                      </p>
                      {c.advice && (
                        <p>
                          <span className="font-medium text-slate-700">Advice:</span> {c.advice}
                        </p>
                      )}
                    </div>
                    {rx.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {rx.map((item, idx) => (
                          <Badge key={idx} tone="blue">
                            {item.medicine} · {item.frequency} · {item.duration}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        )}
      </Card>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit patient details"
        description={patient.uhid}
        size="lg"
      >
        <PatientForm
          initial={patient}
          submitLabel="Save changes"
          onSubmit={handleUpdate}
          onCancel={() => setEditOpen(false)}
        />
      </Modal>
    </div>
  );
}
