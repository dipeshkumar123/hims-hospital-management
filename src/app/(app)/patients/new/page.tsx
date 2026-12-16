"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, LinkButton, PageHeader } from "@/components/ui";
import { PatientForm, type PatientFormValues } from "@/components/PatientForm";
import { useToast } from "@/components/Toast";
import { api } from "@/lib/client";
import type { Patient } from "@/lib/types";

export default function NewPatientPage() {
  const router = useRouter();
  const toast = useToast();

  async function handleSubmit(values: PatientFormValues) {
    const res = await api<{ patient: Patient }>("/api/patients", {
      method: "POST",
      body: values,
    });
    toast.success(`Patient registered. UHID: ${res.patient.uhid}`);
    router.push(`/patients/${res.patient.id}`);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Register Patient"
        description="A unique UHID is generated automatically when you save."
        actions={
          <LinkButton href="/patients" variant="secondary" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to patients
          </LinkButton>
        }
      />
      <Card className="p-5 sm:p-6">
        <PatientForm submitLabel="Register patient" onSubmit={handleSubmit} onCancel={() => router.push("/patients")} />
      </Card>
    </div>
  );
}
