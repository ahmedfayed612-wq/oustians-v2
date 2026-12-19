import "server-only";
import { db, schema, type Tx } from "@/db";

type Entry = {
  actorId: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown>;
};

/** Append-only record of privileged actions (approvals, roles, moderation). */
export async function audit(entry: Entry, tx?: Tx) {
  await (tx ?? db).insert(schema.auditLog).values({
    actorId: entry.actorId,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    reason: entry.reason ?? null,
    metadata: entry.metadata ?? null,
  });
}
