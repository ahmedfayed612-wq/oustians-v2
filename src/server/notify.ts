import "server-only";
import { db, schema, type Tx } from "@/db";

type Kind = (typeof schema.notificationKind.enumValues)[number];

export async function notify(
  n: { userId: string; actorId?: string | null; kind: Kind; entityId?: string | null; data?: Record<string, string | number | null> },
  tx?: Tx,
) {
  if (n.actorId && n.actorId === n.userId) return;
  await (tx ?? db).insert(schema.notifications).values({
    userId: n.userId,
    actorId: n.actorId ?? null,
    kind: n.kind,
    entityId: n.entityId ?? null,
    data: n.data ?? null,
  });
}
