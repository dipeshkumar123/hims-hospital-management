"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  CalendarPlus,
  ClipboardPlus,
  DoorOpen,
  ReceiptIndianRupee,
  UserPlus,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  LinkButton,
  LoadingBlock,
  PageHeader,
  StatCard,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { api, errorMessage } from "@/lib/client";
import { label } from "@/lib/constants";
import { formatCurrency, formatDate, formatTime, statusTone } from "@/lib/format";
import type { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const user = useSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api<DashboardData>("/api/dashboard");
      setData(res);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return <LoadingBlock label="Loading dashboard..." />;

  const { cards } = data;
  const canRegister = user.role === "ADMIN" || user.role === "RECEPTION";
  const canBill = user.role === "ADMIN" || user.role === "BILLING";

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description="Here is what is happening across the hospital today."
        actions={
          <>
            {canRegister && (
              <>
                <LinkButton href="/patients/new" size="sm">
                  <UserPlus className="h-3.5 w-3.5" />
                  Register Patient
                </LinkButton>
                <LinkButton href="/appointments?book=1" variant="secondary" size="sm">
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Book Appointment
                </LinkButton>
                <LinkButton href="/admissions?new=1" variant="secondary" size="sm">
                  <ClipboardPlus className="h-3.5 w-3.5" />
                  New Admission
                </LinkButton>
              </>
            )}
            {canBill && (
              <LinkButton href="/billing?new=1" variant="secondary" size="sm">
                <ReceiptIndianRupee className="h-3.5 w-3.5" />
                Create Bill
              </LinkButton>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Patients"
          value={cards.totalPatients}
          sub="Registered in the system"
          icon={<Users className="h-5 w-5" />}
          tone="teal"
        />
        <StatCard
          label="Today's Appointments"
          value={cards.todayAppointments}
          sub={user.role === "DOCTOR" ? "Assigned to you today" : "Scheduled for today"}
          icon={<CalendarDays className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Active Admissions"
          value={cards.activeAdmissions}
          sub="Patients currently admitted"
          icon={<ClipboardPlus className="h-5 w-5" />}
          tone="purple"
        />
        <StatCard
          label="Beds Occupied"
          value={`${cards.occupiedBeds} / ${cards.totalBeds}`}
          sub={`${data.bedCounts.CLEANING ?? 0} cleaning · ${data.bedCounts.MAINTENANCE ?? 0} maintenance`}
          icon={<BedDouble className="h-5 w-5" />}
          tone="red"
        />
        <StatCard
          label="Beds Available"
          value={cards.availableBeds}
          sub="Ready for allocation"
          icon={<DoorOpen className="h-5 w-5" />}
          tone="green"
        />
        <StatCard
          label="Pending Dues"
          value={formatCurrency(cards.pendingDues)}
          sub={`${cards.pendingBills} bill(s) awaiting payment · ${formatCurrency(cards.todayCollections)} collected today`}
          icon={<ReceiptIndianRupee className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Today&apos;s Appointments</h2>
                <p className="text-xs text-slate-500">
                  {user.role === "DOCTOR" ? "Your OPD schedule for today" : "OPD schedule for today"}
                </p>
              </div>
              <Link
                href="/appointments"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.todayAppointments.length === 0 ? (
              <EmptyState
                title="No appointments today"
                description="Book an appointment to see it appear here."
                action={
                  canRegister ? (
                    <LinkButton href="/appointments?book=1" size="sm">
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Book Appointment
                    </LinkButton>
                  ) : undefined
                }
              />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Time</Th>
                    <Th>Patient</Th>
                    <Th>Doctor</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Action</Th>
                  </tr>
                </thead>
                <tbody>
                  {data.todayAppointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-slate-50/60">
                      <Td className="whitespace-nowrap font-medium text-slate-900">
                        {formatTime(appt.scheduledAt)}
                      </Td>
                      <Td>
                        <p className="font-medium text-slate-900">{appt.patient.fullName}</p>
                        <p className="text-xs text-slate-500">{appt.patient.uhid}</p>
                      </Td>
                      <Td>
                        <p className="text-slate-800">{appt.doctor.name}</p>
                        <p className="text-xs text-slate-500">{appt.doctor.department}</p>
                      </Td>
                      <Td>
                        <Badge tone={statusTone(appt.status)}>{label(appt.status)}</Badge>
                      </Td>
                      <Td className="text-right">
                        <Link
                          href={`/appointments/${appt.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                        >
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Active Admissions</h2>
                <p className="text-xs text-slate-500">Currently admitted inpatients</p>
              </div>
              <Link
                href="/admissions"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.activeAdmissions.length === 0 ? (
              <EmptyState
                title="No active admissions"
                description="Admit a patient from the Admissions page."
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.activeAdmissions.map((adm) => (
                  <li key={adm.id}>
                    <Link
                      href={`/admissions/${adm.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {adm.patient.fullName}
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            {adm.patient.uhid}
                          </span>
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {adm.bed.ward.name} · Bed {adm.bed.bedNumber} · {adm.doctor.name}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="hidden text-xs text-slate-500 sm:inline">
                          Since {formatDate(adm.admittedAt)}
                        </span>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Ward Occupancy</h2>
              <p className="text-xs text-slate-500">Live bed status by ward</p>
            </div>
            <div className="space-y-4 px-5 py-4">
              {data.wards.map((ward) => {
                const pct = ward.total > 0 ? Math.round((ward.occupied / ward.total) * 100) : 0;
                return (
                  <div key={ward.id}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-800">{ward.name}</span>
                      <span className="text-xs text-slate-500">
                        {ward.occupied}/{ward.total} occupied
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 80 ? "bg-rose-500" : pct >= 50 ? "bg-amber-500" : "bg-teal-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {ward.available} bed(s) available
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Recent Registrations</h2>
                <p className="text-xs text-slate-500">Newest patients</p>
              </div>
              <Link
                href="/patients"
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                All patients <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {data.recentPatients.length === 0 ? (
              <EmptyState title="No patients yet" description="Register the first patient to get started." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {data.recentPatients.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/patients/${p.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-slate-50/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{p.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {p.uhid} · {label(p.gender)}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-500">{formatDate(p.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
