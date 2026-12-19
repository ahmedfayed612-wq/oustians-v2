import "server-only";
import { and, desc, eq, isNull, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAuthors, type AuthorDTO } from "./feed";
import { blockedEitherWay } from "./graph";

export type NotificationDTO = {
  id: string;
  kind: (typeof schema.notificationKind.enumValues)[number];
  actor: AuthorDTO | null;
  entityId: string | null;
  data: Record<string, string | number | null> | null;
  read: boolean;
  createdAt: string;
  href: string;
};

function hrefFor(kind: NotificationDTO["kind"], entityId: string | null, actor: AuthorDTO | null) {
  switch (kind) {
    case "connection_request":
    case "connection_accepted":
      return actor ? `/u/${actor.handle}` : "/search";
    case "post_reaction":
    case "comment":
    case "comment_reply":
      return entityId ? `/p/${entityId}` : "/";
    case "message":
      return entityId ? `/messages/${entityId}` : "/messages";
    case "group_invite":
    case "group_joined":
      return entityId ? `/groups/${entityId}` : "/groups";
    case "event_update":
      return entityId ? `/events/${entityId}` : "/events";
    default:
      return "/";
  }
}

export async function listNotifications(me: string, before?: string | null, limit = 30) {
  const rows = await db
    .select()
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.userId, me),
        before ? lt(schema.notifications.createdAt, new Date(before)) : undefined,
        sql`(${schema.notifications.actorId} is null or not ${blockedEitherWay(me, schema.notifications.actorId)})`,
      ),
    )
    .orderBy(desc(schema.notifications.createdAt))
    .limit(limit + 1);
  const page = rows.slice(0, limit);
  const actors = await getAuthors(page.map((r) => r.actorId).filter((x): x is string => Boolean(x)));
  return {
    items: page.map((n) => {
      const actor = n.actorId ? (actors.get(n.actorId) ?? null) : null;
      return {
        id: n.id,
        kind: n.kind,
        actor,
        entityId: n.entityId,
        data: n.data,
        read: Boolean(n.readAt),
        createdAt: n.createdAt.toISOString(),
        href: hrefFor(n.kind, n.entityId, actor),
      } satisfies NotificationDTO;
    }),
    hasMore: rows.length > limit,
  };
}

export async function markAllRead(me: string) {
  await db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.userId, me), isNull(schema.notifications.readAt)));
}
