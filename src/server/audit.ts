import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { requestContext } from "@/server/security/request";

type AuditEntry = {
  actor?: { id: string; name: string } | null;
  action: string;
  entityType?: string;
  entityId?: string;
  summary: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Append an audit record. Never include passwords, tokens or full personal
 * records in metadata — store identifiers and changed field names instead.
 */
export async function audit(entry: AuditEntry, client: Pick<typeof db, "auditLog"> = db) {
  let ctx: { ipHash: string; userAgent: string } | null = null;
  try {
    ctx = await requestContext();
  } catch {
    ctx = null; // outside a request (scripts)
  }
  await client.auditLog.create({
    data: {
      actorId: entry.actor?.id,
      actorName: entry.actor?.name,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary.slice(0, 500),
      metadata: entry.metadata,
      ipHash: ctx?.ipHash,
      userAgent: ctx?.userAgent,
    },
  });
}

/** Names of fields whose values differ — safe to log without values. */
export function changedFields<T extends Record<string, unknown>>(before: T, after: Partial<T>): string[] {
  return Object.keys(after).filter((k) => {
    const a = before[k];
    const b = after[k];
    if (a instanceof Date || b instanceof Date) return String(a) !== String(b);
    return JSON.stringify(a) !== JSON.stringify(b);
  });
}
