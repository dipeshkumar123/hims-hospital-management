"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Stethoscope } from "lucide-react";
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
  Th,
  Textarea,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { useToast } from "@/components/Toast";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { DEPARTMENTS } from "@/lib/constants";
import { formatCurrency } from "@/lib/format";
import type { Doctor } from "@/lib/types";

export default function DoctorsPage() {
  const user = useSession();
  const toast = useToast();
  const [doctors, setDoctors] = useState<Doctor[] | null>(null);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Doctor | null>(null);

  const isAdmin = user.role === "ADMIN";

  const load = useCallback(async () => {
    try {
      const res = await api<{ doctors: Doctor[] }>("/api/doctors");
      setDoctors(res.doctors);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Doctors"
        description="Doctor profiles, departments, specialities and OPD availability."
        actions={
          isAdmin ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Doctor
            </Button>
          ) : undefined
        }
      />

      {error && <Alert tone="error">{error}</Alert>}

      {!doctors && !error ? (
        <LoadingBlock label="Loading doctors..." />
      ) : doctors && doctors.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Stethoscope className="h-6 w-6" />}
            title="No doctors added yet"
            description="Add doctor profiles so appointments can be booked."
          />
        </Card>
      ) : (
        doctors && (
          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>Doctor</Th>
                  <Th>Department</Th>
                  <Th>Speciality</Th>
                  <Th>Availability</Th>
                  <Th className="text-right">Consultation Fee</Th>
                  <Th>Status</Th>
                  {isAdmin && <Th className="text-right">Action</Th>}
                </tr>
              </thead>
              <tbody>
                {doctors.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/60">
                    <Td>
                      <p className="font-medium text-slate-900">{doc.name}</p>
                      <p className="text-xs text-slate-500">
                        {doc.phone}
                        {doc.email ? ` · ${doc.email}` : ""}
                      </p>
                      {doc.user && (
                        <p className="mt-0.5 text-[11px] text-teal-700">
                          Login: {doc.user.email}
                        </p>
                      )}
                    </Td>
                    <Td>{doc.department}</Td>
                    <Td>{doc.speciality}</Td>
                    <Td className="max-w-[220px] text-xs">{doc.availability}</Td>
                    <Td className="text-right font-medium">{formatCurrency(doc.consultationFee)}</Td>
                    <Td>
                      <Badge tone={doc.active ? "green" : "gray"}>
                        {doc.active ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    {isAdmin && (
                      <Td className="text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setEditing(doc);
                            setModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )
      )}

      {modalOpen && (
        <DoctorModal
          doctor={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(doc, created) => {
            toast.success(created ? `${doc.name} added.` : `${doc.name} updated.`);
            setModalOpen(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function DoctorModal({
  doctor,
  onClose,
  onSaved,
}: {
  doctor: Doctor | null;
  onClose: () => void;
  onSaved: (doctor: Doctor, created: boolean) => void;
}) {
  const [name, setName] = useState(doctor?.name ?? "");
  const [department, setDepartment] = useState<string>(doctor?.department ?? DEPARTMENTS[0]);
  const [speciality, setSpeciality] = useState(doctor?.speciality ?? "");
  const [phone, setPhone] = useState(doctor?.phone ?? "");
  const [email, setEmail] = useState(doctor?.email ?? "");
  const [availability, setAvailability] = useState(doctor?.availability ?? "");
  const [fee, setFee] = useState(String(doctor?.consultationFee ?? 500));
  const [active, setActive] = useState(doctor?.active ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});
    setSaving(true);
    try {
      const body = {
        name,
        department,
        speciality,
        phone,
        email,
        availability,
        consultationFee: Number(fee),
        active,
      };
      const res = doctor
        ? await api<{ doctor: Doctor }>(`/api/doctors/${doctor.id}`, { method: "PATCH", body })
        : await api<{ doctor: Doctor }>("/api/doctors", { method: "POST", body });
      onSaved(res.doctor, !doctor);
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
      title={doctor ? "Edit doctor profile" : "Add doctor"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="doc-name" error={errors.name} required>
            <Input
              id="doc-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dr. Arjun Mehta"
            />
          </Field>
          <Field label="Department" htmlFor="doc-dept" error={errors.department} required>
            <Select
              id="doc-dept"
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
          <Field label="Speciality" htmlFor="doc-spec" error={errors.speciality} required>
            <Input
              id="doc-spec"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              placeholder="e.g. Consultant Physician"
            />
          </Field>
          <Field label="Phone" htmlFor="doc-phone" error={errors.phone} required>
            <Input
              id="doc-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile number"
            />
          </Field>
          <Field label="Email (optional)" htmlFor="doc-email" error={errors.email}>
            <Input
              id="doc-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@hims.demo"
            />
          </Field>
          <Field
            label="Consultation fee (₹)"
            htmlFor="doc-fee"
            error={errors.consultationFee}
            required
          >
            <Input
              id="doc-fee"
              type="number"
              min={0}
              step="1"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
            />
          </Field>
          <Field
            label="OPD availability"
            htmlFor="doc-avail"
            error={errors.availability}
            required
            className="sm:col-span-2"
          >
            <Textarea
              id="doc-avail"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Mon–Sat, 09:00 AM – 5:00 PM"
            />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          Active (accepting appointments)
        </label>

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {doctor ? "Save changes" : "Add doctor"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
