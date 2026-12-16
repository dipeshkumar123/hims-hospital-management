"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  LoadingBlock,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/ui";
import { api, errorMessage } from "@/lib/client";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { AuditLog } from "@/lib/types";

function formatDetails(details: string | null): string {
  if (!details) return "—";
  try {
    const parsed = JSON.parse(details) as Record<string, unknown>;
    return Object.entries(parsed)
      .filter(([, value]) => value !== null && value !== undefined && value !== "")
      .map(([key, value]) => {
        const readableKey = key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
        return `${readableKey}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`;
      })
      .join(" · ");
  } catch {
    return details;
  }
}

function actionTone(action: string): "red" | "teal" | "blue" | "green" | "amber" {
  if (action.includes("OVERRIDE")) return "red";
  if (action.includes("PAYMENT") || action.includes("BILL")) return "green";
  if (action.includes("DISCHARGE")) return "blue";
  if (action.includes("ADMISSION") || action.includes("BED")) return "amber";
  return "teal";
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api<{ logs: AuditLog[] }>("/api/audit-logs");
      setLogs(res.logs);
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
        title="Audit Log"
        description="Record of key actions, including Admin overrides on discharge. Admin only."
      />

      {error && <Alert tone="error">{error}</Alert>}

      {!logs && !error ? (
        <LoadingBlock label="Loading audit log..." />
      ) : logs && logs.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No audit entries yet"
            description="Actions like discharge overrides and payments will be recorded here."
          />
        </Card>
      ) : (
        logs && (
          <Card>
            <Table>
              <thead>
                <tr>
                  <Th>Date &amp; Time</Th>
                  <Th>User</Th>
                  <Th>Action</Th>
                  <Th>Entity</Th>
                  <Th>Details</Th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <Td className="whitespace-nowrap text-xs">{formatDateTime(log.createdAt)}</Td>
                    <Td>
                      <p className="font-medium text-slate-900">{log.user?.name ?? "System"}</p>
                      <p className="text-xs text-slate-500">
                        {log.user ? ROLE_LABELS[log.user.role as Role] ?? log.user.role : "—"}
                      </p>
                    </Td>
                    <Td>
                      <Badge tone={actionTone(log.action)}>{log.action.replace(/_/g, " ")}</Badge>
                    </Td>
                    <Td>
                      <p className="text-slate-800">{log.entity}</p>
                      {log.entityId && (
                        <p className="max-w-[120px] truncate font-mono text-[11px] text-slate-400">
                          {log.entityId}
                        </p>
                      )}
                    </Td>
                    <Td className="max-w-md text-xs text-slate-600">{formatDetails(log.details)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        )
      )}
    </div>
  );
}
