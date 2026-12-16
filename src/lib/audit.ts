import type { Prisma } from "@prisma/client";

/** Write an audit log entry inside an existing transaction. */
export async function logAudit(
  tx: Prisma.TransactionClient,
  userId: string | null,
  action: string,
  entity: string,
  entityId: string | null,
  details?: Record<string, unknown>
) {
  await tx.auditLog.create({
    data: {
      userId,
      action,
      entity,
      entityId,
      details: details ? JSON.stringify(details) : null,
    },
  });
}
