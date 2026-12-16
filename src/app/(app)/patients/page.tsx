"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Eye, Search, UserPlus, Users } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  Input,
  LinkButton,
  LoadingBlock,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { useSession } from "@/components/Session";
import { api, errorMessage } from "@/lib/client";
import { label } from "@/lib/constants";
import { calcAge, formatDate } from "@/lib/format";
import type { Patient } from "@/lib/types";

export default function PatientsPage() {
  const user = useSession();
  const [patients, setPatients] = useState<Patient[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (q: string) => {
    try {
      const res = await api<{ patients: Patient[] }>(
        `/api/patients${q ? `?q=${encodeURIComponent(q)}` : ""}`
      );
      setPatients(res.patients);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    load(query.trim());
  }

  const canRegister = user.role === "ADMIN" || user.role === "RECEPTION";

  return (
    <div>
      <PageHeader
        title="Patients"
        description="Search patient records by name, UHID or phone number."
        actions={
          canRegister ? (
            <LinkButton href="/patients/new" size="sm">
              <UserPlus className="h-3.5 w-3.5" />
              Register Patient
            </LinkButton>
          ) : undefined
        }
      />

      <Card>
        <div className="border-b border-slate-200 p-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                placeholder="Search by name, UHID or phone..."
                aria-label="Search patients"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-teal-700"
            >
              Search
            </button>
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  load("");
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {error && (
          <div className="p-4">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        {!patients && !error ? (
          <LoadingBlock label="Loading patients..." />
        ) : patients && patients.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title={query ? "No patients match your search" : "No patients registered yet"}
            description={
              query
                ? "Try a different name, UHID or phone number."
                : "Register the first patient to start the workflow."
            }
            action={
              canRegister && !query ? (
                <LinkButton href="/patients/new" size="sm">
                  <UserPlus className="h-3.5 w-3.5" />
                  Register Patient
                </LinkButton>
              ) : undefined
            }
          />
        ) : (
          patients && (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>UHID</Th>
                    <Th>Patient</Th>
                    <Th>Age / Gender</Th>
                    <Th>Phone</Th>
                    <Th>Blood Group</Th>
                    <Th>Registered</Th>
                    <Th className="text-right">Action</Th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <Td className="whitespace-nowrap font-mono text-xs font-medium text-slate-700">
                        {p.uhid}
                      </Td>
                      <Td>
                        <Link
                          href={`/patients/${p.id}`}
                          className="font-medium text-slate-900 hover:text-teal-700"
                        >
                          {p.fullName}
                        </Link>
                      </Td>
                      <Td>
                        {calcAge(p.dateOfBirth)} yrs · {label(p.gender)}
                      </Td>
                      <Td className="whitespace-nowrap">{p.phone}</Td>
                      <Td>
                        {p.bloodGroup ? (
                          <Badge tone="red">{p.bloodGroup}</Badge>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </Td>
                      <Td className="whitespace-nowrap">{formatDate(p.createdAt)}</Td>
                      <Td className="text-right">
                        <Link
                          href={`/patients/${p.id}`}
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
              <p className="px-4 py-3 text-xs text-slate-500">
                Showing {patients.length} patient{patients.length === 1 ? "" : "s"}
              </p>
            </>
          )
        )}
      </Card>
    </div>
  );
}
