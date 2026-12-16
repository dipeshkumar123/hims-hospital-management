"use client";

import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import { api, errorMessage, fieldErrors } from "@/lib/client";
import { parseJsonArray, parseJsonObject } from "@/lib/format";
import type { Consultation, PrescriptionItem, Vitals } from "@/lib/types";

const EMPTY_RX: PrescriptionItem = { medicine: "", dosage: "", frequency: "", duration: "" };

export function ConsultationForm({
  appointmentId,
  initial,
  onSaved,
  onCancel,
}: {
  appointmentId: string;
  initial?: Consultation | null;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const initialVitals = parseJsonObject<Vitals>(initial?.vitals) ?? {};
  const initialRx = parseJsonArray<PrescriptionItem>(initial?.prescription);

  const [symptoms, setSymptoms] = useState(initial?.symptoms ?? "");
  const [diagnosis, setDiagnosis] = useState(initial?.diagnosis ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [advice, setAdvice] = useState(initial?.advice ?? "");
  const [vitals, setVitals] = useState<Vitals>({
    bp: initialVitals.bp ?? "",
    pulse: initialVitals.pulse ?? "",
    temp: initialVitals.temp ?? "",
    spo2: initialVitals.spo2 ?? "",
    weight: initialVitals.weight ?? "",
  });
  const [rx, setRx] = useState<PrescriptionItem[]>(
    initialRx.length > 0 ? initialRx : [{ ...EMPTY_RX }]
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function updateRx(index: number, key: keyof PrescriptionItem, value: string) {
    setRx((rows) => rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));
  }

  function removeRx(index: number) {
    setRx((rows) => (rows.length === 1 ? [{ ...EMPTY_RX }] : rows.filter((_, i) => i !== index)));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");
    setErrors({});

    const cleanedRx = rx.filter((row) =>
      Object.values(row).some((value) => value.trim().length > 0)
    );
    const incomplete = cleanedRx.some((row) =>
      Object.values(row).some((value) => value.trim().length === 0)
    );
    if (incomplete) {
      setFormError("Complete all fields for each medicine, or remove the incomplete row.");
      return;
    }

    setSaving(true);
    try {
      await api(`/api/appointments/${appointmentId}/consultation`, {
        method: "POST",
        body: {
          symptoms,
          diagnosis,
          notes,
          advice,
          vitals,
          prescription: cleanedRx,
        },
      });
      onSaved();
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
        <Field label="Symptoms / chief complaints" htmlFor="symptoms" error={errors.symptoms} required>
          <Textarea
            id="symptoms"
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            placeholder="e.g. Fever and cough for 3 days"
          />
        </Field>
        <Field label="Diagnosis" htmlFor="diagnosis" error={errors.diagnosis} required>
          <Textarea
            id="diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="e.g. Acute bronchitis"
          />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Vitals (optional)</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Field label="BP (mmHg)" htmlFor="vital-bp">
            <Input
              id="vital-bp"
              value={vitals.bp ?? ""}
              onChange={(e) => setVitals((v) => ({ ...v, bp: e.target.value }))}
              placeholder="120/80"
            />
          </Field>
          <Field label="Pulse (bpm)" htmlFor="vital-pulse">
            <Input
              id="vital-pulse"
              value={vitals.pulse ?? ""}
              onChange={(e) => setVitals((v) => ({ ...v, pulse: e.target.value }))}
              placeholder="78"
            />
          </Field>
          <Field label="Temp (°F)" htmlFor="vital-temp">
            <Input
              id="vital-temp"
              value={vitals.temp ?? ""}
              onChange={(e) => setVitals((v) => ({ ...v, temp: e.target.value }))}
              placeholder="98.6"
            />
          </Field>
          <Field label="SpO2 (%)" htmlFor="vital-spo2">
            <Input
              id="vital-spo2"
              value={vitals.spo2 ?? ""}
              onChange={(e) => setVitals((v) => ({ ...v, spo2: e.target.value }))}
              placeholder="98"
            />
          </Field>
          <Field label="Weight (kg)" htmlFor="vital-weight">
            <Input
              id="vital-weight"
              value={vitals.weight ?? ""}
              onChange={(e) => setVitals((v) => ({ ...v, weight: e.target.value }))}
              placeholder="68"
            />
          </Field>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Clinical notes" htmlFor="notes" error={errors.notes}>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Examination findings, test results, observations..."
          />
        </Field>
        <Field label="Advice" htmlFor="advice" error={errors.advice}>
          <Textarea
            id="advice"
            value={advice}
            onChange={(e) => setAdvice(e.target.value)}
            placeholder="Diet, rest, precautions, follow-up..."
          />
        </Field>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-medium text-slate-700">Prescription</p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setRx((rows) => [...rows, { ...EMPTY_RX }])}
          >
            <Plus className="h-3.5 w-3.5" />
            Add medicine
          </Button>
        </div>
        <div className="space-y-2">
          {rx.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[1.4fr_1fr_1.2fr_1fr_auto]"
            >
              <Input
                aria-label={`Medicine ${index + 1}`}
                value={row.medicine}
                onChange={(e) => updateRx(index, "medicine", e.target.value)}
                placeholder="Medicine name"
              />
              <Input
                aria-label={`Dosage ${index + 1}`}
                value={row.dosage}
                onChange={(e) => updateRx(index, "dosage", e.target.value)}
                placeholder="Dosage"
              />
              <Input
                aria-label={`Frequency ${index + 1}`}
                value={row.frequency}
                onChange={(e) => updateRx(index, "frequency", e.target.value)}
                placeholder="Frequency"
              />
              <Input
                aria-label={`Duration ${index + 1}`}
                value={row.duration}
                onChange={(e) => updateRx(index, "duration", e.target.value)}
                placeholder="Duration"
              />
              <button
                type="button"
                onClick={() => removeRx(index)}
                className="flex h-9 w-9 items-center justify-center self-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Remove medicine ${index + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Leave the row empty if no medicines are prescribed.
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={saving}>
          {initial ? "Update consultation" : "Save consultation & complete visit"}
        </Button>
      </div>
    </form>
  );
}
