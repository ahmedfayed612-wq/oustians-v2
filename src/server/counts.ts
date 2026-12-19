import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export async function unreadCounts(userId: string) {
  const [n] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  const [m] = await db
    .select({ c: sql<number>`coalesce(sum(${schema.conversationMembers.unreadCount}) filter (where ${schema.conversationMembers.mutedAt} is null), 0)::int` })
    .from(schema.conversationMembers)
    .where(eq(schema.conversationMembers.userId, userId));
  const [g] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(schema.presentationGroupMembers)
    .where(and(eq(schema.presentationGroupMembers.userId, userId), eq(schema.presentationGroupMembers.status, "invited")));
  return { notifications: n?.c ?? 0, messages: m?.c ?? 0, groupInvites: g?.c ?? 0 };
}
