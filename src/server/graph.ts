import "server-only";
import { and, eq, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";

export const pair = (a: string, b: string) => (a < b ? { low: a, high: b } : { low: b, high: a });

/** SQL: true when either side blocked the other. */
export function blockedEitherWay(me: string, other: AnyPgColumn | SQL) {
  return sql`exists (select 1 from blocks b where (b.blocker_id = ${me} and b.blocked_id = ${other}) or (b.blocker_id = ${other} and b.blocked_id = ${me}))`;
}

/** SQL: true when me and other have an accepted connection. */
export function connectedTo(me: string, other: AnyPgColumn | SQL) {
  return sql`exists (select 1 from connections c where c.status = 'accepted' and ((c.user_low = ${me} and c.user_high = ${other}) or (c.user_high = ${me} and c.user_low = ${other})))`;
}

/** SQL: profile row (aliased p) is an active member. */
export const activeMember = sql`(p.status = 'approved' or (p.status = 'suspended' and p.suspended_until is not null and p.suspended_until <= now())) and p.deletion_requested_at is null`;

/**
 * Can `me` see content (posts, stories, full profile) authored by `author`?
 * Public accounts are visible to approved OUST members, never the internet.
 * Private accounts are visible to accepted connections only.
 */
export function canSeeAuthor(me: string, author: AnyPgColumn | SQL) {
  return sql`(${author} = ${me} or (
    not ${blockedEitherWay(me, author)}
    and exists (select 1 from profiles p where p.user_id = ${author} and ${activeMember}
      and (not p.is_private or ${connectedTo(me, author)}))
  ))`;
}

export type Relation = {
  self: boolean;
  blockedByMe: boolean;
  blockedMe: boolean;
  connection: "none" | "connected" | "outgoing" | "incoming" | "declined_by_them" | "declined_by_me";
  connectionId: string | null;
  retryAt: Date | null;
  muted: boolean;
};

export async function relationBetween(me: string, other: string, retryDays = 7): Promise<Relation> {
  if (me === other)
    return { self: true, blockedByMe: false, blockedMe: false, connection: "none", connectionId: null, retryAt: null, muted: false };
  const { low, high } = pair(me, other);
  const [conn] = await db
    .select()
    .from(schema.connections)
    .where(and(eq(schema.connections.userLow, low), eq(schema.connections.userHigh, high)));
  const blocks = await db
    .select()
    .from(schema.blocks)
    .where(
      or(
        and(eq(schema.blocks.blockerId, me), eq(schema.blocks.blockedId, other)),
        and(eq(schema.blocks.blockerId, other), eq(schema.blocks.blockedId, me)),
      ),
    );
  const [mute] = await db
    .select()
    .from(schema.mutes)
    .where(and(eq(schema.mutes.muterId, me), eq(schema.mutes.mutedId, other)));
  let connection: Relation["connection"] = "none";
  let retryAt: Date | null = null;
  if (conn) {
    if (conn.status === "accepted") connection = "connected";
    else if (conn.status === "pending") connection = conn.requesterId === me ? "outgoing" : "incoming";
    else if (conn.status === "declined") {
      connection = conn.requesterId === me ? "declined_by_them" : "declined_by_me";
      if (conn.requesterId === me && conn.respondedAt) {
        retryAt = new Date(conn.respondedAt.getTime() + retryDays * 86400000);
        if (retryAt <= new Date()) {
          connection = "none";
          retryAt = null;
        }
      }
    }
  }
  return {
    self: false,
    blockedByMe: blocks.some((b) => b.blockerId === me),
    blockedMe: blocks.some((b) => b.blockerId === other),
    connection,
    connectionId: conn?.id ?? null,
    retryAt,
    muted: Boolean(mute),
  };
}

export async function areConnected(a: string, b: string) {
  const { low, high } = pair(a, b);
  const [c] = await db
    .select({ id: schema.connections.id })
    .from(schema.connections)
    .where(and(eq(schema.connections.userLow, low), eq(schema.connections.userHigh, high), eq(schema.connections.status, "accepted")));
  return Boolean(c);
}
