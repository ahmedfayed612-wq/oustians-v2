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
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  replyTo: { id: string; senderId: string; body: string; deleted: boolean } | null;
  tick: Tick;
  deliveredAt: string | null;
  seenAt: string | null;
  reactions: { emoji: string; userId: string }[];
};

export type ConversationSummary = {
  id: string;
  other: AuthorDTO;
  lastMessage: { body: string; senderId: string; createdAt: string; deleted: boolean; tick: Tick } | null;
  unread: number;
  muted: boolean;
  canSend: boolean;
};

export async function listConversations(me: string): Promise<ConversationSummary[]> {
  const rows = await db.execute<{
    id: string;
    other: string;
    unread: number;
    muted: boolean;
    m_body: string | null;
    m_sender: string | null;
    m_at: Date | null;
    m_deleted: boolean | null;
    m_delivered: Date | null;
    m_seen: Date | null;
    blocked: boolean;
    connected: boolean;
  }>(sql`
    select c.id,
      case when c.user_low = ${me} then c.user_high else c.user_low end as other,
      cm.unread_count as unread, cm.muted_at is not null as muted,
      lm.body as m_body, lm.sender_id as m_sender, lm.created_at as m_at, lm.deleted_for_all_at is not null as m_deleted,
      r.delivered_at as m_delivered, r.seen_at as m_seen,
      ${blockedEitherWay(me, sql`case when c.user_low = ${me} then c.user_high else c.user_low end`)} as blocked,
      exists (select 1 from connections x where x.user_low = c.user_low and x.user_high = c.user_high and x.status = 'accepted') as connected
    from conversations c
    join conversation_members cm on cm.conversation_id = c.id and cm.user_id = ${me}
    left join lateral (
      select m.* from messages m
      where m.conversation_id = c.id and not exists (select 1 from message_hides h where h.message_id = m.id and h.user_id = ${me})
      order by m.created_at desc limit 1
    ) lm on true
    left join message_receipts r on r.message_id = lm.id and r.user_id <> ${me}
    where c.last_message_at is not null
    order by c.last_message_at desc
    limit 100`);
  const others = await getAuthors(rows.rows.map((r) => r.other));
  return rows.rows
    .filter((r) => others.has(r.other))
    .map((r) => ({
      id: r.id,
      other: others.get(r.other)!,
      unread: r.unread,
      muted: r.muted,
      canSend: r.connected && !r.blocked,
      lastMessage: r.m_at
        ? {
            body: r.m_deleted ? "" : (r.m_body ?? ""),
            senderId: r.m_sender!,
            createdAt: new Date(r.m_at).toISOString(),
            deleted: Boolean(r.m_deleted),
            tick: r.m_seen ? "seen" : r.m_delivered ? "delivered" : "sent",
          }
        : null,
    }));
}

/** Membership check; returns the other participant. */
export async function conversationFor(me: string, conversationId: string) {
  const [c] = await db
    .select({ c: schema.conversations, cm: schema.conversationMembers })
    .from(schema.conversations)
    .innerJoin(schema.conversationMembers, and(eq(schema.conversationMembers.conversationId, schema.conversations.id), eq(schema.conversationMembers.userId, me)))
    .where(eq(schema.conversations.id, conversationId));
  if (!c) return null;
  const other = c.c.userLow === me ? c.c.userHigh : c.c.userLow;
  return { id: c.c.id, other, muted: Boolean(c.cm.mutedAt) };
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

export async function getMessagesByIds(me: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db.select().from(schema.messages).where(inArray(schema.messages.id, ids));
  return hydrate(me, rows);
}

async function hydrate(me: string, rows: (typeof schema.messages.$inferSelect)[]): Promise<MessageDTO[]> {
  if (!rows.length) return [];
  const ids = rows.map((m) => m.id);
  const replyIds = rows.map((m) => m.replyToId).filter((x): x is string => Boolean(x));
  const [receipts, reactions, replies] = await Promise.all([
    db.select().from(schema.messageReceipts).where(inArray(schema.messageReceipts.messageId, ids)),
    db.select().from(schema.messageReactions).where(inArray(schema.messageReactions.messageId, ids)),
    replyIds.length ? db.select().from(schema.messages).where(inArray(schema.messages.id, replyIds)) : Promise.resolve([]),
  ]);
  return rows.map((m) => {
    const r = receipts.find((x) => x.messageId === m.id && x.userId !== m.senderId);
    const reply = m.replyToId ? replies.find((x) => x.id === m.replyToId) : null;
    const deleted = Boolean(m.deletedForAllAt);
    return {
      id: m.id,
      senderId: m.senderId,
      body: deleted ? "" : m.body,
      createdAt: m.createdAt.toISOString(),
      editedAt: m.editedAt?.toISOString() ?? null,
      deleted,
      replyTo: reply ? { id: reply.id, senderId: reply.senderId, body: reply.deletedForAllAt ? "" : reply.body.slice(0, 160), deleted: Boolean(reply.deletedForAllAt) } : null,
      tick: r?.seenAt ? "seen" : r?.deliveredAt ? "delivered" : "sent",
      deliveredAt: m.senderId === me ? (r?.deliveredAt?.toISOString() ?? null) : null,
      seenAt: m.senderId === me ? (r?.seenAt?.toISOString() ?? null) : null,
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
