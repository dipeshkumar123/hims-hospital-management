"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  LogIn,
  Pencil,
  Pill,
  Stethoscope,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  LoadingBlock,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { ConsultationForm } from "@/components/ConsultationForm";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage } from "@/lib/client";
import { label } from "@/lib/constants";
import {
  calcAge,
  formatDateTime,
  parseJsonArray,
  parseJsonObject,
  statusTone,
} from "@/lib/format";
import type { AppointmentDetail, PrescriptionItem, Vitals } from "@/lib/types";

export default function AppointmentDetailPage() {
  const params = useParams<{ id: string }>();
  const user = useSession();
  const toast = useToast();
  const [appointment, setAppointment] = useState<AppointmentDetail | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ appointment: AppointmentDetail }>(
        `/api/appointments/${params.id}`
      );
      setAppointment(res.appointment);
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
          href="/appointments"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to appointments
        </Link>
      </div>
    );
  }
  if (!appointment) return <LoadingBlock label="Loading appointment..." />;

  const canManage = user.role === "ADMIN" || user.role === "RECEPTION";
  const canConsult =
    user.role === "ADMIN" || (user.role === "DOCTOR" && user.doctorId === appointment.doctorId);
  const consultation = appointment.consultation;
  const rx = parseJsonArray<PrescriptionItem>(consultation?.prescription);
  const vitals = parseJsonObject<Vitals>(consultation?.vitals);
  const vitalEntries = vitals
    ? (
        [
          ["BP", vitals.bp, "mmHg"],
          ["Pulse", vitals.pulse, "bpm"],
          ["Temp", vitals.temp, "°F"],
          ["SpO2", vitals.spo2, "%"],
          ["Weight", vitals.weight, "kg"],
        ] as const
      ).filter(([, value]) => value && value.trim().length > 0)
    : [];

  async function changeStatus(status: string) {
    setBusy(true);
    try {
      await api(`/api/appointments/${appointment!.id}`, { method: "PATCH", body: { status } });
      toast.success(`Appointment marked as ${label(status)}.`);
      setCancelOpen(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="mb-4">
        <Link
          href="/appointments"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to appointments
        </Link>
      </div>

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                {appointment.patient.fullName}
              </h1>
              <Badge tone={statusTone(appointment.status)}>{label(appointment.status)}</Badge>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              <Link
                href={`/patients/${appointment.patient.id}`}
                className="font-mono text-teal-700 hover:underline"
              >
                {appointment.patient.uhid}
              </Link>
              {appointment.patient.gender && appointment.patient.dateOfBirth && (
                <>
                  {" "}
                  · {calcAge(appointment.patient.dateOfBirth)} yrs · {label(appointment.patient.gender)}
                </>
              )}
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              {appointment.status === "BOOKED" && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => changeStatus("CONFIRMED")}
                  loading={busy}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm
                </Button>
              )}
              {(appointment.status === "BOOKED" || appointment.status === "CONFIRMED") && (
                <Button size="sm" onClick={() => changeStatus("CHECKED_IN")} loading={busy}>
                  <LogIn className="h-3.5 w-3.5" />
                  Check in
                </Button>
              )}
              {(appointment.status === "BOOKED" ||
                appointment.status === "CONFIRMED" ||
                appointment.status === "CHECKED_IN") && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:bg-rose-50"
                  onClick={() => setCancelOpen(true)}
                  loading={busy}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Scheduled</p>
              <p className="font-medium text-slate-800">{formatDateTime(appointment.scheduledAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Doctor</p>
              <p className="font-medium text-slate-800">{appointment.doctor.name}</p>
              <p className="text-xs text-slate-500">
                {appointment.doctor.speciality ?? appointment.doctor.department}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-medium text-slate-800">{appointment.department}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-xs text-slate-500">Reason for visit</p>
              <p className="font-medium text-slate-800">{appointment.reason}</p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Consultation</h2>
            <p className="text-xs text-slate-500">
              Symptoms, diagnosis, vitals, advice and prescription
            </p>
          </div>
          {consultation && !editing && canConsult && (
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit consultation
            </Button>
          )}
        </div>

        <div className="p-5">
          {appointment.status === "CANCELLED" ? (
            <EmptyState
              title="Appointment cancelled"
              description="A cancelled appointment cannot be consulted."
            />
          ) : consultation && !editing ? (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Symptoms
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">
                    {consultation.symptoms}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Diagnosis
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-slate-900">
                    {consultation.diagnosis}
                  </p>
                </div>
              </div>

              {vitalEntries.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Vitals
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {vitalEntries.map(([name, value, unit]) => (
                      <Badge key={name} tone="blue">
                        {name}: {value} {unit}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {(consultation.notes || consultation.advice) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {consultation.notes && (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Clinical notes
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                        {consultation.notes}
                      </p>
                    </div>
                  )}
                  {consultation.advice && (
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Advice
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                        {consultation.advice}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <Pill className="h-3.5 w-3.5" />
                  Prescription
                </p>
                {rx.length === 0 ? (
                  <p className="text-sm text-slate-500">No medicines prescribed.</p>
                ) : (
                  <div className="overflow-hidden rounded-lg border border-slate-200">
                    <Table>
                      <thead>
                        <tr>
                          <Th>Medicine</Th>
                          <Th>Dosage</Th>
                          <Th>Frequency</Th>
                          <Th>Duration</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {rx.map((item, index) => (
                          <tr key={index}>
                            <Td className="font-medium text-slate-900">{item.medicine}</Td>
                            <Td>{item.dosage}</Td>
                            <Td>{item.frequency}</Td>
                            <Td>{item.duration}</Td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-500">
                Recorded by {consultation.doctor?.name ?? appointment.doctor.name} on{" "}
                {formatDateTime(consultation.createdAt)}
              </p>
            </div>
          ) : canConsult ? (
            <div>
              {!consultation && (
                <Alert tone="info" className="mb-4">
                  Saving the consultation marks this visit as <strong>Completed</strong>.
                </Alert>
              )}
              <ConsultationForm
                appointmentId={appointment.id}
                initial={consultation}
                onSaved={() => {
                  toast.success("Consultation saved. Visit marked as completed.");
                  setEditing(false);
                  load();
                }}
                onCancel={consultation ? () => setEditing(false) : undefined}
              />
            </div>
          ) : (
            <EmptyState
              title="No consultation recorded yet"
              description={
                user.role === "DOCTOR"
                  ? "Only the assigned doctor can record the consultation for this appointment."
                  : "The assigned doctor can open this appointment and record the consultation."
              }
            />
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel appointment?"
        message={`This will cancel the appointment for ${appointment.patient.fullName}. The time slot will become free again.`}
        confirmLabel="Cancel appointment"
        tone="danger"
        loading={busy}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => changeStatus("CANCELLED")}
      />
    </div>
  );
}
