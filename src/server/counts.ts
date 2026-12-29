import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type Counts = { notifications: number; messages: number; groupInvites: number };

/** Unread counts for many people in one query. */
export async function unreadCountsFor(userIds: string[]): Promise<Map<string, Counts>> {
  if (!userIds.length) return new Map();
  const { rows } = await db.execute<{ id: string; n: number; m: number; g: number }>(sql`
    select u.id,
      (select count(*)::int from notifications x where x.user_id = u.id and x.read_at is null) as n,
      (select coalesce(sum(x.unread_count) filter (where x.muted_at is null), 0)::int from conversation_members x where x.user_id = u.id) as m,
      (select count(*)::int from presentation_group_members x where x.user_id = u.id and x.status = 'invited') as g
    from unnest(${sql.param(userIds)}::uuid[]) as u(id)`);
  return new Map(rows.map((r) => [r.id, { notifications: r.n, messages: r.m, groupInvites: r.g }]));
}

export async function unreadCounts(userId: string): Promise<Counts> {
  return (await unreadCountsFor([userId])).get(userId)!;
}
