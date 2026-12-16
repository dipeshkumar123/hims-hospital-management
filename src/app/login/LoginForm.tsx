"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  CalendarCheck2,
  HeartPulse,
  Lock,
  Mail,
  ReceiptIndianRupee,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { Alert, Button, Field, Input } from "@/components/ui";
import { api, errorMessage } from "@/lib/client";

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@hims.demo", note: "Full access + override" },
  { role: "Reception", email: "reception@hims.demo", note: "Registration, OPD, IPD" },
  { role: "Doctor", email: "doctor@hims.demo", note: "Consultations" },
  { role: "Nurse", email: "nurse@hims.demo", note: "Bed status" },
  { role: "Billing", email: "billing@hims.demo", note: "Bills & payments" },
  { role: "Lab", email: "lab@hims.demo", note: "Lab charges" },
];

const DEMO_PASSWORD = "Demo@1234";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@hims.demo");
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/login", { method: "POST", body: { email, password } });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Branding panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 px-6 py-8 text-white sm:px-10 lg:w-[46%] lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
            <HeartPulse className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Aarogya HIMS</p>
            <p className="text-xs font-medium text-teal-100/80">
              Hospital Information Management System
            </p>
          </div>
        </div>

        <div className="relative mt-10 max-w-lg lg:mt-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
            One connected workflow from registration to discharge.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-teal-50/85">
            Manage patients, OPD appointments, doctor consultations, IPD admissions, bed
            allocation, itemised billing and discharge in one place.
          </p>

          <ul className="mt-8 grid gap-3 text-sm text-teal-50/90 sm:grid-cols-2">
            <li className="flex items-center gap-2.5">
              <CalendarCheck2 className="h-4 w-4 shrink-0 text-teal-200" />
              Appointments &amp; OPD queue
            </li>
            <li className="flex items-center gap-2.5">
              <Stethoscope className="h-4 w-4 shrink-0 text-teal-200" />
              Doctor consultations &amp; Rx
            </li>
            <li className="flex items-center gap-2.5">
              <BedDouble className="h-4 w-4 shrink-0 text-teal-200" />
              Wards, beds &amp; admissions
            </li>
            <li className="flex items-center gap-2.5">
              <ReceiptIndianRupee className="h-4 w-4 shrink-0 text-teal-200" />
              Itemised bills &amp; payments
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-teal-200" />
              Role-based access &amp; audit log
            </li>
          </ul>
        </div>

        <p className="relative mt-10 text-xs text-teal-100/70 lg:mt-0">
          Demo application with fictional data only. Not for clinical use.
        </p>
      </div>

      {/* Login panel */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Sign in to your workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Use a demo account below or enter your credentials.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && <Alert tone="error">{error}</Alert>}

            <Field label="Email address" htmlFor="email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  className="pl-9"
                  placeholder="you@hospital.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </Field>

            <Field label="Password" htmlFor="password" required>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className="pl-9"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </Field>

            <Button type="submit" className="w-full" loading={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="mt-8">
            <div className="mb-3 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Demo accounts — click to fill
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const selected = email === account.email;
                return (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(DEMO_PASSWORD);
                      setError("");
                    }}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      selected
                        ? "border-teal-400 bg-teal-50 ring-1 ring-teal-400"
                        : "border-slate-200 bg-white hover:border-teal-300 hover:bg-teal-50/40"
                    }`}
                  >
                    <p className="text-sm font-semibold text-slate-800">{account.role}</p>
                    <p className="truncate text-xs text-slate-500">{account.email}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{account.note}</p>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-xs text-slate-500">
              Password for all demo accounts:{" "}
              <span className="font-mono font-semibold text-slate-700">{DEMO_PASSWORD}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
