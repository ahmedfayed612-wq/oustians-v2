import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAuthors, type AuthorDTO } from "./feed";

export type GroupMember = AuthorDTO & { status: "invited" | "active" | "declined" | "left"; owner: boolean };
export type GroupDTO = {
  id: string;
  title: string;
  subject: string;
  deadline: string | null;
  archived: boolean;
  ownerId: string;
  myStatus: "owner" | "invited" | "active" | null;
  members: GroupMember[];
  activeCount: number;
  invitedCount: number;
  maxInvites: number;
  /** The group's chat, for the owner and active members. */
  chat: { id: string; unread: number } | null;
};

export async function listMyGroups(me: string, maxInvites: number) {
  const mine = await db
    .select({ groupId: schema.presentationGroupMembers.groupId })
    .from(schema.presentationGroupMembers)
    .where(and(eq(schema.presentationGroupMembers.userId, me), inArray(schema.presentationGroupMembers.status, ["invited", "active"])));
  const owned = await db.select({ id: schema.presentationGroups.id }).from(schema.presentationGroups).where(eq(schema.presentationGroups.ownerId, me));
  const ids = [...new Set([...mine.map((m) => m.groupId), ...owned.map((o) => o.id)])];
  if (!ids.length) return [];
  const groups = await db
    .select()
    .from(schema.presentationGroups)
    .where(inArray(schema.presentationGroups.id, ids))
    .orderBy(sql`${schema.presentationGroups.archivedAt} is not null`, sql`${schema.presentationGroups.deadline} asc nulls last`, desc(schema.presentationGroups.createdAt));
  return hydrate(me, groups, maxInvites);
}

export async function getGroup(me: string, id: string, maxInvites: number) {
  const [g] = await db.select().from(schema.presentationGroups).where(eq(schema.presentationGroups.id, id));
  if (!g) return null;
  const [dto] = await hydrate(me, [g], maxInvites);
  // Visible to the owner and to invited/active members only.
  return dto.myStatus ? dto : null;
}

async function hydrate(me: string, groups: (typeof schema.presentationGroups.$inferSelect)[], maxInvites: number): Promise<GroupDTO[]> {
  if (!groups.length) return [];
  const members = await db
    .select()
    .from(schema.presentationGroupMembers)
    .where(inArray(schema.presentationGroupMembers.groupId, groups.map((g) => g.id)));
  const chats = await db
    .select({ groupId: schema.conversations.groupId, id: schema.conversations.id, unread: schema.conversationMembers.unreadCount })
    .from(schema.conversations)
    .innerJoin(schema.conversationMembers, and(eq(schema.conversationMembers.conversationId, schema.conversations.id), eq(schema.conversationMembers.userId, me)))
    .where(inArray(schema.conversations.groupId, groups.map((g) => g.id)));
  const authors = await getAuthors([...members.map((m) => m.userId), ...groups.map((g) => g.ownerId)]);
  return groups.map((g) => {
    const ms = members.filter((m) => m.groupId === g.id);
    const chat = chats.find((c) => c.groupId === g.id);
    const mineRow = ms.find((m) => m.userId === me);
    const list: GroupMember[] = [
      { ...authors.get(g.ownerId)!, status: "active" as const, owner: true },
      ...ms
        .filter((m) => m.userId !== g.ownerId && (m.status === "active" || m.status === "invited"))
        .sort((a, b) => (a.status === b.status ? a.createdAt.getTime() - b.createdAt.getTime() : a.status === "active" ? -1 : 1))
        .map((m) => ({ ...authors.get(m.userId)!, status: m.status, owner: false })),
    ].filter((m) => m.id);
    return {
      id: g.id,
      title: g.title,
      subject: g.subject,
      deadline: g.deadline?.toISOString() ?? null,
      archived: Boolean(g.archivedAt),
      ownerId: g.ownerId,
      myStatus: g.ownerId === me ? "owner" : mineRow && (mineRow.status === "invited" || mineRow.status === "active") ? mineRow.status : null,
      members: list,
      activeCount: list.filter((m) => m.status === "active").length,
      invitedCount: list.filter((m) => m.status === "invited").length,
      maxInvites,
      chat: chat ? { id: chat.id, unread: chat.unread } : null,
    };
  });
}

/** Connections who can be invited (not already in or invited). */
export async function invitableConnections(me: string, groupId: string) {
  const rows = await db.execute<{ id: string }>(sql`
    select case when c.user_low = ${me} then c.user_high else c.user_low end as id
    from connections c
    where c.status = 'accepted' and (c.user_low = ${me} or c.user_high = ${me})
      and not exists (
        select 1 from presentation_group_members m where m.group_id = ${groupId}
          and m.user_id = case when c.user_low = ${me} then c.user_high else c.user_low end
          and m.status in ('invited','active'))`);
  const a = await getAuthors(rows.rows.map((r) => r.id));
  return [...a.values()].sort((x, y) => x.name.localeCompare(y.name));
}

export async function activeGroup(id: string) {
  const [g] = await db
    .select()
    .from(schema.presentationGroups)
    .where(and(eq(schema.presentationGroups.id, id), isNull(schema.presentationGroups.archivedAt)));
  return g ?? null;
}
