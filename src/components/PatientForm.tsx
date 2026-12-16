"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, Field, Input, Select, Textarea } from "@/components/ui";
import { errorMessage, fieldErrors } from "@/lib/client";
import { BLOOD_GROUPS, GENDERS, label } from "@/lib/constants";
import { toDateInput } from "@/lib/format";
import type { Patient } from "@/lib/types";

export type PatientFormValues = {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodGroup: string;
  allergies: string;
};

export function PatientForm({
  initial,
  submitLabel = "Save patient",
  onSubmit,
  onCancel,
}: {
  initial?: Partial<Patient>;
  submitLabel?: string;
  onSubmit: (values: PatientFormValues) => Promise<void>;
  onCancel?: () => void;
}) {
  const [values, setValues] = useState<PatientFormValues>({
    fullName: initial?.fullName ?? "",
    dateOfBirth: initial?.dateOfBirth ? toDateInput(initial.dateOfBirth) : "",
    gender: initial?.gender ?? "MALE",
    phone: initial?.phone ?? "",
    email: initial?.email ?? "",
    address: initial?.address ?? "",
    emergencyContactName: initial?.emergencyContactName ?? "",
    emergencyContactPhone: initial?.emergencyContactPhone ?? "",
    bloodGroup: initial?.bloodGroup ?? "",
    allergies: initial?.allergies ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function set<K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="fullName" error={errors.fullName} required className="sm:col-span-2">
          <Input
            id="fullName"
            value={values.fullName}
            onChange={(e) => set("fullName", e.target.value)}
            placeholder="e.g. Ramesh Kumar"
            autoComplete="off"
          />
        </Field>

        <Field label="Date of birth" htmlFor="dateOfBirth" error={errors.dateOfBirth} required>
          <Input
            id="dateOfBirth"
            type="date"
            max={toDateInput()}
            value={values.dateOfBirth}
            onChange={(e) => set("dateOfBirth", e.target.value)}
          />
        </Field>

        <Field label="Gender" htmlFor="gender" error={errors.gender} required>
          <Select id="gender" value={values.gender} onChange={(e) => set("gender", e.target.value)}>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {label(g)}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Phone number" htmlFor="phone" error={errors.phone} required>
          <Input
            id="phone"
            type="tel"
            value={values.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="10-digit mobile number"
          />
        </Field>

        <Field label="Email (optional)" htmlFor="email" error={errors.email}>
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="patient@example.com"
          />
        </Field>

        <Field label="Blood group (optional)" htmlFor="bloodGroup" error={errors.bloodGroup}>
          <Select
            id="bloodGroup"
            value={values.bloodGroup}
            onChange={(e) => set("bloodGroup", e.target.value)}
          >
            <option value="">Not known</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Address" htmlFor="address" error={errors.address} required className="sm:col-span-2">
          <Textarea
            id="address"
            value={values.address}
            onChange={(e) => set("address", e.target.value)}
            placeholder="House / street / area / city / PIN"
          />
        </Field>

        <Field
          label="Emergency contact name"
          htmlFor="emergencyContactName"
          error={errors.emergencyContactName}
          required
        >
          <Input
            id="emergencyContactName"
            value={values.emergencyContactName}
            onChange={(e) => set("emergencyContactName", e.target.value)}
            placeholder="Full name and relation"
          />
        </Field>

        <Field
          label="Emergency contact phone"
          htmlFor="emergencyContactPhone"
          error={errors.emergencyContactPhone}
          required
        >
          <Input
            id="emergencyContactPhone"
            type="tel"
            value={values.emergencyContactPhone}
            onChange={(e) => set("emergencyContactPhone", e.target.value)}
            placeholder="10-digit mobile number"
          />
        </Field>

        <Field
          label="Known allergies (optional)"
          htmlFor="allergies"
          error={errors.allergies}
          className="sm:col-span-2"
        >
          <Input
            id="allergies"
            value={values.allergies}
            onChange={(e) => set("allergies", e.target.value)}
            placeholder="e.g. Penicillin, Sulfa drugs"
          />
        </Field>
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
