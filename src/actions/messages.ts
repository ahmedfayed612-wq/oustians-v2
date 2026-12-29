"use server";

import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { MESSAGE_EMOJI } from "@/lib/reactions";
import { areConnected, blockedEitherWay } from "@/server/graph";
import {
  DELETE_ALL_WINDOW_MS,
  EDIT_WINDOW_MS,
  conversationFor,
  getMessages,
  getMessagesByIds,
  listConversations,
  markSeen,
  openConversation,
} from "@/server/messages";

const uuid = z.string().uuid();

/** A group chat is open until the group is archived; a 1:1 chat needs an accepted connection and no block. */
async function canSendTo(me: string, c: NonNullable<Awaited<ReturnType<typeof conversationFor>>>) {
  return c.group ? !c.group.archived : canMessage(me, c.other);
}

async function canMessage(me: string, other: string) {
  if (!(await areConnected(me, other))) return false;
  const [b] = await db.execute<{ blocked: boolean }>(sql`select ${blockedEitherWay(me, sql`${other}::uuid`)} as blocked`).then((r) => r.rows);
  return !b.blocked;
}

export async function openConversationAction(userId: string) {
  return run(uuid, userId, async (other) => {
    const v = await memberOrThrow();
    if (!(await canMessage(v.user.id, other))) fail("not_connected");
    const id = await openConversation(v.user.id, other);
    if (!id) fail("not_connected");
    return { id };
  });
}

export async function listConversationsAction() {
  return run(z.object({}), {}, async () => {
    const v = await memberOrThrow();
    return listConversations(v.user.id);
  });
}

export async function loadMessagesAction(input: { conversationId: string; before?: string | null }) {
  return run(z.object({ conversationId: uuid, before: z.string().datetime().nullish() }), input, async (d) => {
    const v = await memberOrThrow();
    const c = await conversationFor(v.user.id, d.conversationId);
    if (!c) fail("not_found");
    const page = await getMessages(v.user.id, d.conversationId, d.before);
    if (!d.before) await markSeen(v.user.id, d.conversationId);
    return page;
  });
}

export async function refreshMessagesAction(input: { conversationId: string; ids: string[] }) {
  return run(z.object({ conversationId: uuid, ids: z.array(uuid).max(100) }), input, async (d) => {
    const v = await memberOrThrow();
    const c = await conversationFor(v.user.id, d.conversationId);
    if (!c) fail("not_found");
    return getMessagesByIds(v.user.id, d.conversationId, d.ids);
  });
}

/** Idempotent on the client-generated id: a retry never duplicates. */
export async function sendMessageAction(input: { id: string; conversationId: string; body: string; replyToId?: string | null }) {
  return run(
    z.object({ id: uuid, conversationId: uuid, body: z.string().trim().min(1, "invalid").max(4000), replyToId: uuid.nullish() }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "message");
      const me = v.user.id;
      const c = await conversationFor(me, d.conversationId);
      if (!c) fail("not_found");
      if (!(await canSendTo(me, c))) fail(c.group ? "group_archived" : "not_connected");
      if (d.replyToId) {
        const [r] = await db
          .select({ id: schema.messages.id })
          .from(schema.messages)
          .where(and(eq(schema.messages.id, d.replyToId), eq(schema.messages.conversationId, d.conversationId)));
        if (!r) fail("not_found");
      }
      await db
        .insert(schema.messages)
        .values({ id: d.id, conversationId: d.conversationId, senderId: me, body: d.body, replyToId: d.replyToId ?? null })
        .onConflictDoNothing();
      const [m] = await getMessagesByIds(me, d.conversationId, [d.id]);
      if (!m || m.senderId !== me) fail("conflict");
      return m;
    },
  );
}

export async function editMessageAction(input: { id: string; body: string }) {
  return run(z.object({ id: uuid, body: z.string().trim().min(1, "invalid").max(4000) }), input, async (d) => {
    const v = await memberOrThrow();
    const [m] = await db.select({ conversationId: schema.messages.conversationId }).from(schema.messages).where(eq(schema.messages.id, d.id));
    const c = m && (await conversationFor(v.user.id, m.conversationId));
    if (!c) fail("not_found"); // also after leaving a group
    if (!(await canSendTo(v.user.id, c))) fail(c.group ? "group_archived" : "not_connected"); // also after a block
    const res = await db
      .update(schema.messages)
      .set({ body: d.body, editedAt: new Date() })
      .where(
        and(
          eq(schema.messages.id, d.id),
          eq(schema.messages.senderId, v.user.id),
          sql`${schema.messages.deletedForAllAt} is null`,
          sql`${schema.messages.createdAt} > now() - make_interval(secs => ${EDIT_WINDOW_MS / 1000})`,
        ),
      )
      .returning({ id: schema.messages.id });
    if (!res.length) fail("edit_window_closed");
    return (await getMessagesByIds(v.user.id, m.conversationId, [d.id]))[0];
  });
}

export async function deleteMessageAction(input: { id: string; forAll: boolean }) {
  return run(z.object({ id: uuid, forAll: z.boolean() }), input, async (d) => {
    const v = await memberOrThrow();
    const me = v.user.id;
    const [m] = await db.select().from(schema.messages).where(eq(schema.messages.id, d.id));
    if (!m || !(await conversationFor(me, m.conversationId))) fail("not_found");
    if (d.forAll) {
      if (m.senderId !== me || Date.now() - m.createdAt.getTime() > DELETE_ALL_WINDOW_MS) fail("delete_window_closed");
      await db.update(schema.messages).set({ deletedForAllAt: new Date() }).where(eq(schema.messages.id, d.id));
      await db.delete(schema.messageReactions).where(eq(schema.messageReactions.messageId, d.id));
    } else {
      await db.insert(schema.messageHides).values({ messageId: d.id, userId: me }).onConflictDoNothing();
    }
    return null;
  });
}

export async function reactMessageAction(input: { id: string; emoji: string | null }) {
  return run(z.object({ id: uuid, emoji: z.enum(MESSAGE_EMOJI).nullable() }), input, async (d) => {
    const v = await memberOrThrow();
    await limit(v.user.id, "reaction");
    const me = v.user.id;
    const [m] = await db.select().from(schema.messages).where(eq(schema.messages.id, d.id));
    const c = m && !m.deletedForAllAt ? await conversationFor(me, m.conversationId) : null;
    if (!c) fail("not_found");
    // After a block you can take a reaction back, not add one.
    if (d.emoji !== null && !c.group && !(await canMessage(me, c.other))) fail("not_connected");
    if (d.emoji === null) {
      await db.delete(schema.messageReactions).where(and(eq(schema.messageReactions.messageId, d.id), eq(schema.messageReactions.userId, me)));
    } else {
      await db
        .insert(schema.messageReactions)
        .values({ messageId: d.id, userId: me, emoji: d.emoji })
        .onConflictDoUpdate({ target: [schema.messageReactions.messageId, schema.messageReactions.userId], set: { emoji: d.emoji, createdAt: new Date() } });
    }
    return (await getMessagesByIds(me, m.conversationId, [d.id]))[0];
  });
}

export async function markSeenAction(conversationId: string) {
  return run(uuid, conversationId, async (id) => {
    const v = await memberOrThrow();
    if (!(await conversationFor(v.user.id, id))) fail("not_found");
    await markSeen(v.user.id, id);
    return null;
  });
}

export async function muteConversationAction(input: { conversationId: string; muted: boolean }) {
  return run(z.object({ conversationId: uuid, muted: z.boolean() }), input, async (d) => {
    const v = await memberOrThrow();
    await db
      .update(schema.conversationMembers)
      .set({ mutedAt: d.muted ? new Date() : null })
      .where(and(eq(schema.conversationMembers.conversationId, d.conversationId), eq(schema.conversationMembers.userId, v.user.id)));
    return null;
  });
}
