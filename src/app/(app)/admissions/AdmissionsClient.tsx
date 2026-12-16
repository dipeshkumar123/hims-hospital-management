"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ClipboardPlus, Eye, Search } from "lucide-react";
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
import { DEPARTMENTS, label } from "@/lib/constants";
import { formatCurrency, formatDateTime, statusTone, toDateTimeInput } from "@/lib/format";
import type { Admission, Bed, Doctor, Patient } from "@/lib/types";

export default function AdmissionsClient() {
  const user = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const canAdmit = ["ADMIN", "RECEPTION", "DOCTOR"].includes(user.role);

  const [admissions, setAdmissions] = useState<Admission[] | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ADMITTED");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(
    () => searchParams.get("new") === "1" && canAdmit
  );

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (query.trim()) params.set("q", query.trim());
    try {
      const res = await api<{ admissions: Admission[] }>(
        `/api/admissions?${params.toString()}`
      );
      setAdmissions(res.admissions);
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
        title="Admissions (IPD)"
        description="Admit patients, allocate beds and track current inpatients."
        actions={
          canAdmit ? (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <ClipboardPlus className="h-3.5 w-3.5" />
              New Admission
            </Button>
          ) : undefined
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="adm-status">
              Admission status
            </label>
            <Select
              id="adm-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ADMITTED">Active (Admitted)</option>
              <option value="DISCHARGED">Discharged</option>
              <option value="">All admissions</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="adm-q">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="adm-q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder="Patient name, UHID, doctor or bed number..."
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {!admissions && !error ? (
          <LoadingBlock label="Loading admissions..." />
        ) : admissions && admissions.length === 0 ? (
          <EmptyState
            title="No admissions found"
            description={
              statusFilter === "ADMITTED"
                ? "There are no active inpatients right now."
                : "Try a different filter or search."
            }
            action={
              canAdmit ? (
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  <ClipboardPlus className="h-3.5 w-3.5" />
                  New Admission
                </Button>
              ) : undefined
            }
          />
        ) : (
          admissions && (
            <Table>
              <thead>
                <tr>
                  <Th>Patient</Th>
                  <Th>Doctor</Th>
                  <Th>Ward / Bed</Th>
                  <Th>Admitted</Th>
                  <Th>Reason</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Action</Th>
                </tr>
              </thead>
              <tbody>
                {admissions.map((adm) => (
                  <tr key={adm.id} className="hover:bg-slate-50/60">
                    <Td>
                      <Link
                        href={`/patients/${adm.patient.id}`}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {adm.patient.fullName}
                      </Link>
                      <p className="text-xs text-slate-500">{adm.patient.uhid}</p>
                    </Td>
                    <Td>
                      <p className="text-slate-800">{adm.doctor.name}</p>
                      <p className="text-xs text-slate-500">{adm.department}</p>
                    </Td>
                    <Td>
                      <p className="font-medium text-slate-800">{adm.bed.bedNumber}</p>
                      <p className="text-xs text-slate-500">{adm.bed.ward.name}</p>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">{formatDateTime(adm.admittedAt)}</Td>
                    <Td className="max-w-[200px] truncate">{adm.reason}</Td>
                    <Td>
                      <Badge tone={statusTone(adm.status)}>{label(adm.status)}</Badge>
                    </Td>
                    <Td className="text-right">
                      <Link
                        href={`/admissions/${adm.id}`}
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
        <NewAdmissionModal
          initialPatientId={searchParams.get("patientId") ?? ""}
          onClose={() => {
            setModalOpen(false);
            if (searchParams.get("new")) router.replace("/admissions");
          }}
          onCreated={(admission) => {
            setModalOpen(false);
            router.push(`/admissions/${admission.id}`);
          }}
        />
      )}
    </div>
  );
}

function NewAdmissionModal({
  initialPatientId,
  onClose,
  onCreated,
}: {
  initialPatientId: string;
  onClose: () => void;
  onCreated: (admission: Admission) => void;
}) {
  const toast = useToast();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [patientId, setPatientId] = useState(initialPatientId);
  const [doctorId, setDoctorId] = useState("");
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [bedId, setBedId] = useState("");
  const [reason, setReason] = useState("");
  const [admittedAt, setAdmittedAt] = useState(toDateTimeInput());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<{ patients: Patient[] }>("/api/patients"),
      api<{ doctors: Doctor[] }>("/api/doctors"),
      api<{ beds: Bed[] }>("/api/beds?status=AVAILABLE"),
    ])
      .then(([p, d, b]) => {
        if (cancelled) return;
        setPatients(p.patients);
        setDoctors(d.doctors);
        setBeds(b.beds);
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

  const bedsByWard = useMemo(() => {
    const groups = new Map<string, { wardName: string; beds: Bed[] }>();
    for (const bed of beds) {
      const key = bed.ward?.id ?? bed.wardId;
      const wardName = bed.ward?.name ?? "Ward";
      if (!groups.has(key)) groups.set(key, { wardName, beds: [] });
      groups.get(key)!.beds.push(bed);
    }
    return Array.from(groups.values());
  }, [beds]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const res = await api<{ admission: Admission }>("/api/admissions", {
        method: "POST",
        body: {
          patientId,
          doctorId,
          department,
          bedId,
          reason,
          admittedAt: new Date(admittedAt).toISOString(),
        },
      });
      toast.success(
        `${res.admission.patient.fullName} admitted. Bed ${res.admission.bed.bedNumber} is now Occupied.`
      );
      onCreated(res.admission);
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
      title="New Admission"
      description="Admit a patient and allocate an available bed."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        <Field label="Find patient" htmlFor="adm-patient-search">
          <Input
            id="adm-patient-search"
            value={patientSearch}
            onChange={(e) => setPatientSearch(e.target.value)}
            placeholder="Search by name, UHID or phone..."
            autoComplete="off"
          />
        </Field>

        <Field label="Patient" htmlFor="adm-patient" error={errors.patientId} required>
          <Select
            id="adm-patient"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
          >
            <option value="">Select patient</option>
            {filteredPatients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} · {p.uhid} · {p.phone}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Attending doctor" htmlFor="adm-doctor" error={errors.doctorId} required>
            <Select
              id="adm-doctor"
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                const doc = doctors.find((d) => d.id === e.target.value);
                if (doc) setDepartment(doc.department);
              }}
            >
              <option value="">Select doctor</option>
              {doctors
                .filter((d) => d.active)
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} · {d.department}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Department" htmlFor="adm-dept" error={errors.department} required>
            <Select
              id="adm-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            >
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          label="Available bed"
          htmlFor="adm-bed"
          error={errors.bedId}
          required
          hint={
            beds.length === 0
              ? "No beds are currently available. Free a bed or change its status first."
              : "Only beds with status Available are listed."
          }
        >
          <Select id="adm-bed" value={bedId} onChange={(e) => setBedId(e.target.value)}>
            <option value="">Select available bed</option>
            {bedsByWard.map((group) => (
              <optgroup key={group.wardName} label={group.wardName}>
                {group.beds.map((bed) => (
                  <option key={bed.id} value={bed.id}>
                    {bed.bedNumber}
                    {bed.roomNumber ? ` (Room ${bed.roomNumber})` : ""} ·{" "}
                    {formatCurrency(bed.dailyRate)}/day
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Admission date & time" htmlFor="adm-at" error={errors.admittedAt} required>
            <Input
              id="adm-at"
              type="datetime-local"
              value={admittedAt}
              onChange={(e) => setAdmittedAt(e.target.value)}
            />
          </Field>
          <Field label="Reason for admission" htmlFor="adm-reason" error={errors.reason} required>
            <Textarea
              id="adm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Community-acquired pneumonia"
            />
          </Field>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Admit patient
          </Button>
        </div>
      </form>
    </Modal>
  );
}
