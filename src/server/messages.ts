import "server-only";
import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAuthors, type AuthorDTO } from "./feed";
import { areConnected, blockedEitherWay, pair } from "./graph";

export const EDIT_WINDOW_MS = 15 * 60 * 1000;
export const DELETE_ALL_WINDOW_MS = 60 * 60 * 1000;

export type Tick = "sending" | "sent" | "delivered" | "seen";

export type MessageDTO = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  replyTo: { id: string; senderId: string; senderName: string; body: string; deleted: boolean } | null;
  /** In a group, a tick counts once everyone has reached it. */
  tick: Tick;
  deliveredAt: string | null;
  seenAt: string | null;
  /** Own messages only: who has seen it, first to last. */
  seenBy: { id: string; name: string; at: string }[];
  reactions: { emoji: string; userId: string }[];
};

export type ConversationSummary = {
  id: string;
  /** The other person, or null for a group chat. */
  other: AuthorDTO | null;
  group: { id: string; title: string } | null;
  lastMessage: { body: string; senderId: string; senderName: string; createdAt: string; deleted: boolean; tick: Tick } | null;
  unread: number;
  muted: boolean;
  canSend: boolean;
};

export async function listConversations(me: string): Promise<ConversationSummary[]> {
  const rows = await db.execute<{
    id: string;
    other: string | null;
    g_id: string | null;
    g_title: string | null;
    g_archived: boolean;
    m_name: string | null;
    unread: number;
    muted: boolean;
    m_body: string | null;
    m_sender: string | null;
    m_at: Date | null;
    m_deleted: boolean | null;
    m_delivered: boolean | null;
    m_seen: boolean | null;
    blocked: boolean;
    connected: boolean;
  }>(sql`
    select c.id,
      case when c.user_low = ${me} then c.user_high else c.user_low end as other,
      cm.unread_count as unread, cm.muted_at is not null as muted,
      lm.body as m_body, lm.sender_id as m_sender, lm.created_at as m_at, lm.deleted_for_all_at is not null as m_deleted,
      g.id as g_id, g.title as g_title, g.archived_at is not null as g_archived, sp.display_name as m_name,
      r.delivered as m_delivered, r.seen as m_seen,
      ${blockedEitherWay(me, sql`case when c.user_low = ${me} then c.user_high else c.user_low end`)} as blocked,
      exists (select 1 from connections x where x.user_low = c.user_low and x.user_high = c.user_high and x.status = 'accepted') as connected
    from conversations c
    join conversation_members cm on cm.conversation_id = c.id and cm.user_id = ${me}
    left join lateral (
      select m.* from messages m
      where m.conversation_id = c.id and not exists (select 1 from message_hides h where h.message_id = m.id and h.user_id = ${me})
      order by m.created_at desc limit 1
    ) lm on true
    left join presentation_groups g on g.id = c.group_id
    left join profiles sp on sp.user_id = lm.sender_id
    left join lateral (
      select bool_and(x.delivered_at is not null) as delivered, bool_and(x.seen_at is not null) as seen
      from message_receipts x join conversation_members xm on xm.conversation_id = c.id and xm.user_id = x.user_id
      where x.message_id = lm.id
    ) r on true
    where c.last_message_at is not null
    order by c.last_message_at desc
    limit 100`);
  const others = await getAuthors(rows.rows.flatMap((r) => r.other ?? []));
  return rows.rows
    .filter((r) => r.g_id || (r.other && others.has(r.other)))
    .map((r) => ({
      id: r.id,
      other: r.other ? others.get(r.other)! : null,
      group: r.g_id ? { id: r.g_id, title: r.g_title! } : null,
      unread: r.unread,
      muted: r.muted,
      canSend: r.g_id ? !r.g_archived : r.connected && !r.blocked,
      lastMessage: r.m_at
        ? {
            body: r.m_deleted ? "" : (r.m_body ?? ""),
            senderId: r.m_sender!,
            senderName: r.m_name ?? "",
            createdAt: new Date(r.m_at).toISOString(),
            deleted: Boolean(r.m_deleted),
            tick: r.m_seen ? "seen" : r.m_delivered ? "delivered" : "sent",
          }
        : null,
    }));
}

/** Membership check; returns the other participant, or the group for a group chat. */
export async function conversationFor(me: string, conversationId: string) {
  const [c] = await db
    .select({ c: schema.conversations, cm: schema.conversationMembers, g: schema.presentationGroups })
    .from(schema.conversations)
    .innerJoin(schema.conversationMembers, and(eq(schema.conversationMembers.conversationId, schema.conversations.id), eq(schema.conversationMembers.userId, me)))
    .leftJoin(schema.presentationGroups, eq(schema.presentationGroups.id, schema.conversations.groupId))
    .where(eq(schema.conversations.id, conversationId));
  if (!c) return null;
  const base = { id: c.c.id, muted: Boolean(c.cm.mutedAt) };
  if (c.g) return { ...base, other: null, group: { id: c.g.id, title: c.g.title, archived: Boolean(c.g.archivedAt) } };
  return { ...base, other: (c.c.userLow === me ? c.c.userHigh : c.c.userLow)!, group: null };
}

/** Find or create the 1:1 conversation. Only between accepted connections. */
export async function openConversation(me: string, other: string) {
  if (!(await areConnected(me, other))) return null;
  const { low, high } = pair(me, other);
  const [existing] = await db
    .select({ id: schema.conversations.id })
    .from(schema.conversations)
    .where(and(eq(schema.conversations.userLow, low), eq(schema.conversations.userHigh, high)));
  if (existing) return existing.id;
  return db.transaction(async (tx) => {
    const [c] = await tx
      .insert(schema.conversations)
      .values({ userLow: low, userHigh: high })
      .onConflictDoNothing()
      .returning({ id: schema.conversations.id });
    const id =
      c?.id ??
      (await tx
        .select({ id: schema.conversations.id })
        .from(schema.conversations)
        .where(and(eq(schema.conversations.userLow, low), eq(schema.conversations.userHigh, high))))[0].id;
    await tx
      .insert(schema.conversationMembers)
      .values([
        { conversationId: id, userId: low },
        { conversationId: id, userId: high },
      ])
      .onConflictDoNothing();
    return id;
  });
}

export async function getMessages(me: string, conversationId: string, before?: string | null, limit = 40) {
  const rows = await db
    .select()
    .from(schema.messages)
    .where(
      and(
        eq(schema.messages.conversationId, conversationId),
        sql`not exists (select 1 from message_hides h where h.message_id = ${schema.messages.id} and h.user_id = ${me})`,
        before ? lt(schema.messages.createdAt, new Date(before)) : undefined,
      ),
    )
    .orderBy(desc(schema.messages.createdAt))
    .limit(limit + 1);
  const more = rows.length > limit;
  const page = rows.slice(0, limit).reverse();
  return { messages: await hydrate(me, page), hasMore: more };
}

/** Only messages of this conversation. The caller must have checked that `me` is in it. */
export async function getMessagesByIds(me: string, conversationId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db
    .select()
    .from(schema.messages)
    .where(and(eq(schema.messages.conversationId, conversationId), inArray(schema.messages.id, ids)));
  return hydrate(me, rows);
}

async function hydrate(me: string, rows: (typeof schema.messages.$inferSelect)[]): Promise<MessageDTO[]> {
  if (!rows.length) return [];
  const ids = rows.map((m) => m.id);
  const replyIds = rows.map((m) => m.replyToId).filter((x): x is string => Boolean(x));
  const [receipts, reactions, replies] = await Promise.all([
    // Someone who left a group no longer holds back its ticks.
    db
      .select()
      .from(schema.messageReceipts)
      .where(
        and(
          inArray(schema.messageReceipts.messageId, ids),
          sql`exists (select 1 from messages m join conversation_members cm on cm.conversation_id = m.conversation_id where m.id = ${schema.messageReceipts.messageId} and cm.user_id = ${schema.messageReceipts.userId})`,
        ),
      ),
    db.select().from(schema.messageReactions).where(inArray(schema.messageReactions.messageId, ids)),
    replyIds.length ? db.select().from(schema.messages).where(inArray(schema.messages.id, replyIds)) : Promise.resolve([]),
  ]);
  const people = [...new Set([...rows, ...replies].map((m) => m.senderId).concat(receipts.map((r) => r.userId)))];
  const names = new Map(
    (await db.select({ id: schema.profiles.userId, name: schema.profiles.displayName }).from(schema.profiles).where(inArray(schema.profiles.userId, people))).map((p) => [p.id, p.name ?? ""]),
  );
  /** The moment the last person got there, or null while anyone hasn't. */
  const allBy = (list: (Date | null)[]) => (list.length && list.every(Boolean) ? new Date(Math.max(...list.map((d) => d!.getTime()))) : null);
  return rows.map((m) => {
    const rs = receipts.filter((x) => x.messageId === m.id);
    const deliveredAt = allBy(rs.map((r) => r.deliveredAt));
    const seenAt = allBy(rs.map((r) => r.seenAt));
    const reply = m.replyToId ? replies.find((x) => x.id === m.replyToId) : null;
    const deleted = Boolean(m.deletedForAllAt);
    return {
      id: m.id,
      senderId: m.senderId,
      senderName: names.get(m.senderId) ?? "",
      body: deleted ? "" : m.body,
      createdAt: m.createdAt.toISOString(),
      editedAt: m.editedAt?.toISOString() ?? null,
      deleted,
      replyTo: reply ? { id: reply.id, senderId: reply.senderId, senderName: names.get(reply.senderId) ?? "", body: reply.deletedForAllAt ? "" : reply.body.slice(0, 160), deleted: Boolean(reply.deletedForAllAt) } : null,
      tick: seenAt ? "seen" : deliveredAt ? "delivered" : "sent",
      deliveredAt: m.senderId === me ? (deliveredAt?.toISOString() ?? null) : null,
      seenAt: m.senderId === me ? (seenAt?.toISOString() ?? null) : null,
      seenBy:
        m.senderId === me
          ? rs
              .flatMap((r) => (r.seenAt ? { id: r.userId, name: names.get(r.userId) ?? "", at: r.seenAt.toISOString() } : []))
              .sort((a, b) => a.at.localeCompare(b.at))
          : [],
      reactions: deleted ? [] : reactions.filter((x) => x.messageId === m.id).map((x) => ({ emoji: x.emoji, userId: x.userId })),
    };
  });
}

/** Mark everything in the conversation as seen by me and reset my unread count. */
export async function markSeen(me: string, conversationId: string) {
  await db.execute(sql`
    update message_receipts r set seen_at = now(), delivered_at = coalesce(r.delivered_at, now())
    from messages m
    where m.id = r.message_id and m.conversation_id = ${conversationId} and r.user_id = ${me} and r.seen_at is null`);
  await db
    .update(schema.conversationMembers)
    .set({ unreadCount: 0, lastReadAt: new Date() })
    .where(and(eq(schema.conversationMembers.conversationId, conversationId), eq(schema.conversationMembers.userId, me)));
}
