"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarPlus,
  CheckCircle2,
  Eye,
  LogIn,
  Search,
  XCircle,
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
import { APPOINTMENT_STATUSES, label } from "@/lib/constants";
import { formatDate, formatDateTime, formatTime, statusTone, toDateInput } from "@/lib/format";
import type { Appointment, Doctor, Patient } from "@/lib/types";

const TIME_SLOTS = Array.from({ length: 18 }, (_, i) => {
  const totalMinutes = 9 * 60 + i * 30; // 09:00 to 17:30
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});

export default function AppointmentsClient() {
  const user = useSession();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [error, setError] = useState("");

  const [dateFilter, setDateFilter] = useState(toDateInput());
  const [statusFilter, setStatusFilter] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [query, setQuery] = useState("");

  const canManage = user.role === "ADMIN" || user.role === "RECEPTION";

  const [bookOpen, setBookOpen] = useState(
    () => searchParams.get("book") === "1" && canManage
  );
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (dateFilter) params.set("date", dateFilter);
    if (statusFilter) params.set("status", statusFilter);
    if (doctorFilter) params.set("doctorId", doctorFilter);
    if (query.trim()) params.set("q", query.trim());
    try {
      const res = await api<{ appointments: Appointment[] }>(
        `/api/appointments?${params.toString()}`
      );
      setAppointments(res.appointments);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [dateFilter, statusFilter, doctorFilter, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api<{ doctors: Doctor[] }>("/api/doctors")
      .then((res) => setDoctors(res.doctors))
      .catch(() => undefined);
  }, []);

  async function changeStatus(appt: Appointment, status: string) {
    setActionBusy(true);
    try {
      await api(`/api/appointments/${appt.id}`, { method: "PATCH", body: { status } });
      toast.success(`Appointment marked as ${label(status)}.`);
      setCancelling(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Appointments"
        description={
          user.role === "DOCTOR"
            ? "Your assigned OPD appointments."
            : "Book, confirm, check in and track OPD appointments."
        }
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setBookOpen(true)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              Book Appointment
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="filter-date">
              Date
            </label>
            <Input
              id="filter-date"
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="filter-status">
              Status
            </label>
            <Select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {APPOINTMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </Select>
          </div>
          {user.role !== "DOCTOR" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="filter-doctor">
                Doctor
              </label>
              <Select
                id="filter-doctor"
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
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
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="filter-q">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="filter-q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder="Patient name, UHID or doctor..."
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-xs text-slate-500">
          <span>
            Showing appointments for <strong className="text-slate-700">{dateFilter || "all dates"}</strong>
          </span>
          {(dateFilter !== toDateInput() || statusFilter || doctorFilter || query) && (
            <button
              type="button"
              onClick={() => {
                setDateFilter(toDateInput());
                setStatusFilter("");
                setDoctorFilter("");
                setQuery("");
              }}
              className="font-medium text-teal-700 hover:text-teal-800"
            >
              Reset filters
            </button>
          )}
          <button
            type="button"
            onClick={() => setDateFilter("")}
            className="font-medium text-teal-700 hover:text-teal-800"
          >
            Show all dates
          </button>
        </div>

        {error && (
          <div className="p-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {!appointments && !error ? (
          <LoadingBlock label="Loading appointments..." />
        ) : appointments && appointments.length === 0 ? (
          <EmptyState
            title="No appointments found"
            description="Try changing the date or filters, or book a new appointment."
            action={
              canManage ? (
                <Button size="sm" onClick={() => setBookOpen(true)}>
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Book Appointment
                </Button>
              ) : undefined
            }
          />
        ) : (
          appointments && (
            <Table>
              <thead>
                <tr>
                  <Th>Date &amp; Time</Th>
                  <Th>Patient</Th>
                  <Th>Doctor</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/60">
                    <Td className="whitespace-nowrap">
                      <p className="font-medium text-slate-900">{formatTime(appt.scheduledAt)}</p>
                      <p className="text-xs text-slate-500">{formatDate(appt.scheduledAt)}</p>
                    </Td>
                    <Td>
                      <Link
                        href={`/patients/${appt.patient.id}`}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {appt.patient.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{appt.patient.uhid}</p>
                    </Td>
                    <Td>
                      <p className="text-slate-800">{appt.doctor.name}</p>
                      <p className="text-xs text-slate-500">{appt.doctor.department}</p>
                    </Td>
                    <Td className="max-w-[200px] truncate">{appt.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(appt.status)}>{label(appt.status)}</Badge>
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {canManage && appt.status === "BOOKED" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => changeStatus(appt, "CONFIRMED")}
                            disabled={actionBusy}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Confirm
                          </Button>
                        )}
                        {canManage && (appt.status === "BOOKED" || appt.status === "CONFIRMED") && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => changeStatus(appt, "CHECKED_IN")}
                            disabled={actionBusy}
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            Check in
                          </Button>
                        )}
                        {canManage &&
                          (appt.status === "BOOKED" ||
                            appt.status === "CONFIRMED" ||
                            appt.status === "CHECKED_IN") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => setCancelling(appt)}
                              disabled={actionBusy}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </Button>
                          )}
                        <Link
                          href={`/appointments/${appt.id}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          {user.role === "DOCTOR" && appt.status === "CHECKED_IN"
                            ? "Consult"
                            : "Open"}
                        </Link>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )
        )}
      </Card>

      {bookOpen && (
        <BookingModal
          doctors={doctors}
          initialPatientId={searchParams.get("patientId") ?? ""}
          onClose={() => {
            setBookOpen(false);
            if (searchParams.get("book")) router.replace("/appointments");
          }}
          onBooked={(appt) => {
            toast.success(
              `Appointment booked for ${appt.patient.fullName} with ${appt.doctor.name}.`
            );
            setBookOpen(false);
            setDateFilter(toDateInput(new Date(appt.scheduledAt)));
            setStatusFilter("");
            setDoctorFilter("");
            setQuery("");
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel appointment?"
        message={
          cancelling
            ? `This will cancel the ${formatDateTime(cancelling.scheduledAt)} appointment for ${cancelling.patient.fullName}. The time slot will become free again.`
            : ""
        }
        confirmLabel="Cancel appointment"
        tone="danger"
        loading={actionBusy}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancelling && changeStatus(cancelling, "CANCELLED")}
      />
    </div>
  );
}

function BookingModal({
  onClose,
  doctors,
  initialPatientId,
  onBooked,
}: {
  onClose: () => void;
  doctors: Doctor[];
  initialPatientId: string;
  onBooked: (appt: Appointment) => void;
}) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientId, setPatientId] = useState(initialPatientId);
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(toDateInput());
  const [time, setTime] = useState("10:00");
  const [reason, setReason] = useState("");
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

  const selectedDoctor = doctors.find((d) => d.id === doctorId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ appointment: Appointment }>("/api/appointments", {
        method: "POST",
        body: {
          patientId,
          doctorId,
          scheduledAt: `${date}T${time}:00`,
          reason,
        },
      });
      setReason("");
      onBooked(res.appointment);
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
      title="Book Appointment"
      description="OPD appointment against a patient, doctor and time slot."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        <Field label="Find patient" htmlFor="patient-search" hint="Filter the patient list by name, UHID or phone.">
          <Input
            id="patient-search"
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder="Search patient..."
            autoComplete="off"
          />
        </Field>

        <Field label="Patient" htmlFor="patientId" error={errors.patientId} required>
          <Select id="patientId" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Select patient</option>
            {filteredPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} · {p.uhid} · {p.phone}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Doctor" htmlFor="doctorId" error={errors.doctorId} required>
          <Select id="doctorId" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">Select doctor</option>
            {doctors
              .filter((d) => d.active)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} · {d.department} · ₹{d.consultationFee}
                </option>
              ))}
          </Select>
        </Field>
        {selectedDoctor && (
          <p className="-mt-2 text-xs text-slate-500">
            {selectedDoctor.speciality} · Available: {selectedDoctor.availability}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" htmlFor="appt-date" error={errors.scheduledAt} required>
            <Input
              id="appt-date"
              type="date"
              min={toDateInput()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Time slot" htmlFor="appt-time" error={errors.scheduledAt} required>
            <Select id="appt-time" value={time} onChange={(e) => setTime(e.target.value)}>
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Reason for visit" htmlFor="reason" error={errors.reason} required>
          <Textarea
            id="reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Fever and cough for 3 days"
          />
        </Field>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Book appointment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
