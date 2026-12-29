"use server";

import { revalidatePath } from "next/cache";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getViewer, memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { pair, relationBetween } from "@/server/graph";
import { notify } from "@/server/notify";

const uuid = z.string().uuid();

async function assertActiveMember(userId: string) {
  const [p] = await db
    .select({ status: schema.profiles.status, del: schema.profiles.deletionRequestedAt })
    .from(schema.profiles)
    .where(eq(schema.profiles.userId, userId));
  if (!p || p.status !== "approved" || p.del) fail("not_found");
}

// ---------------------------------------------------------------------------
// Connections: request, accept, decline, withdraw, remove.
// One canonical row per unordered pair; 7-day wait after a decline (D-12).
// ---------------------------------------------------------------------------
export async function requestConnectionAction(userId: string) {
  return run(uuid, userId, async (other) => {
    const v = await memberOrThrow();
    await limit(v.user.id, "connect");
    const me = v.user.id;
    if (me === other) fail("invalid");
    await assertActiveMember(other);
    const rel = await relationBetween(me, other, v.campus.settings.connectionRetryDays);
    if (rel.blockedByMe || rel.blockedMe) fail("blocked");
    if (rel.connection === "connected") fail("already_connected");
    if (rel.connection === "outgoing") fail("request_exists");
    if (rel.connection === "declined_by_them" && rel.retryAt) {
      fail(`connection_cooldown:${Math.ceil((rel.retryAt.getTime() - Date.now()) / 86400000)}`);
    }
    const { low, high } = pair(me, other);
    await db.transaction(async (tx) => {
      if (rel.connection === "incoming") {
        // They already asked: accept instead of creating a second request.
        await tx
          .update(schema.connections)
          .set({ status: "accepted", respondedAt: new Date() })
          .where(and(eq(schema.connections.userLow, low), eq(schema.connections.userHigh, high)));
        await notify({ userId: other, actorId: me, kind: "connection_accepted" }, tx);
        return;
      }
      await tx
        .insert(schema.connections)
        .values({ userLow: low, userHigh: high, requesterId: me, status: "pending" })
        .onConflictDoUpdate({
          target: [schema.connections.userLow, schema.connections.userHigh],
          set: { requesterId: me, status: "pending", createdAt: new Date(), respondedAt: null },
        });
      await notify({ userId: other, actorId: me, kind: "connection_request" }, tx);
    });
    revalidatePath("/", "layout");
    return null;
  });
}

export async function respondConnectionAction(input: { userId: string; accept: boolean }) {
  return run(z.object({ userId: uuid, accept: z.boolean() }), input, async ({ userId: other, accept }) => {
    const v = await memberOrThrow();
    const me = v.user.id;
    const { low, high } = pair(me, other);
    await db.transaction(async (tx) => {
      const res = await tx
        .update(schema.connections)
        .set({ status: accept ? "accepted" : "declined", respondedAt: new Date() })
        .where(
          and(
            eq(schema.connections.userLow, low),
            eq(schema.connections.userHigh, high),
            eq(schema.connections.status, "pending"),
            eq(schema.connections.requesterId, other),
          ),
        )
        .returning({ id: schema.connections.id });
      if (!res.length) fail("not_found");
      if (accept) await notify({ userId: other, actorId: me, kind: "connection_accepted" }, tx);
    });
    revalidatePath("/", "layout");
    return null;
  });
}

/** Withdraw your pending request, or remove an accepted connection. */
export async function removeConnectionAction(userId: string) {
  return run(uuid, userId, async (other) => {
    const v = await memberOrThrow();
    const { low, high } = pair(v.user.id, other);
    await db
      .delete(schema.connections)
      .where(
        and(
          eq(schema.connections.userLow, low),
          eq(schema.connections.userHigh, high),
          or(
            eq(schema.connections.status, "accepted"),
            and(eq(schema.connections.status, "pending"), eq(schema.connections.requesterId, v.user.id)),
          ),
        ),
      );
    revalidatePath("/", "layout");
    return null;
  });
}

/** Block removes any connection and hides both people from each other everywhere. */
export async function blockAction(userId: string) {
  return run(uuid, userId, async (other) => {
    const v = await memberOrThrow();
    if (other === v.user.id) fail("invalid");
    const { low, high } = pair(v.user.id, other);
    await db.transaction(async (tx) => {
      await tx.insert(schema.blocks).values({ blockerId: v.user.id, blockedId: other }).onConflictDoNothing();
      await tx.delete(schema.connections).where(and(eq(schema.connections.userLow, low), eq(schema.connections.userHigh, high)));
      // Pending group invitations between the two are withdrawn.
      const m = schema.presentationGroupMembers;
      const invited = (by: string, who: string) => and(eq(m.userId, who), eq(m.invitedBy, by));
      await tx
        .update(m)
        .set({ status: "left", respondedAt: new Date() })
        .where(and(eq(m.status, "invited"), or(invited(v.user.id, other), invited(other, v.user.id))));
    });
    revalidatePath("/", "layout");
    return null;
  });
}

export async function unblockAction(userId: string) {
  return run(uuid, userId, async (other) => {
    const v = await memberOrThrow();
    await db.delete(schema.blocks).where(and(eq(schema.blocks.blockerId, v.user.id), eq(schema.blocks.blockedId, other)));
    revalidatePath("/", "layout");
    return null;
  });
}

export async function setMuteAction(input: { userId: string; muted: boolean }) {
  return run(z.object({ userId: uuid, muted: z.boolean() }), input, async ({ userId: other, muted }) => {
    const v = await memberOrThrow();
    if (other === v.user.id) fail("invalid");
    if (muted) await db.insert(schema.mutes).values({ muterId: v.user.id, mutedId: other }).onConflictDoNothing();
    else await db.delete(schema.mutes).where(and(eq(schema.mutes.muterId, v.user.id), eq(schema.mutes.mutedId, other)));
    revalidatePath("/", "layout");
    return null;
  });
}

// ---------------------------------------------------------------------------
// Reports and appeals
// ---------------------------------------------------------------------------
const reportSchema = z.object({
  targetType: z.enum(schema.reportTarget.enumValues),
  targetId: uuid,
  reason: z.enum(["spam", "harassment", "hate", "nudity", "violence", "impersonation", "misinformation", "other"]),
  details: z.string().trim().max(500).optional(),
});

const ownerLookup: Record<string, (id: string) => Promise<string | null>> = {
  post: async (id) => (await db.select({ o: schema.posts.authorId }).from(schema.posts).where(eq(schema.posts.id, id)))[0]?.o ?? null,
  comment: async (id) => (await db.select({ o: schema.comments.authorId }).from(schema.comments).where(eq(schema.comments.id, id)))[0]?.o ?? null,
  event: async (id) => (await db.select({ o: schema.events.creatorId }).from(schema.events).where(eq(schema.events.id, id)))[0]?.o ?? null,
  story: async (id) => (await db.select({ o: schema.stories.authorId }).from(schema.stories).where(eq(schema.stories.id, id)))[0]?.o ?? null,
  profile: async (id) => id,
  message: async (id) => (await db.select({ o: schema.messages.senderId }).from(schema.messages).where(eq(schema.messages.id, id)))[0]?.o ?? null,
};

export async function reportAction(input: z.infer<typeof reportSchema>) {
  return run(reportSchema, input, async (d) => {
    const v = await memberOrThrow();
    await limit(v.user.id, "report");
    if (d.targetType === "message") {
      // You can only report a message from a conversation you are in.
      const [ok] = await db
        .select({ id: schema.messages.id })
        .from(schema.messages)
        .innerJoin(
          schema.conversationMembers,
          and(eq(schema.conversationMembers.conversationId, schema.messages.conversationId), eq(schema.conversationMembers.userId, v.user.id)),
        )
        .where(eq(schema.messages.id, d.targetId));
      if (!ok) fail("not_found");
    }
    const owner = await ownerLookup[d.targetType](d.targetId);
    if (!owner) fail("not_found");
    if (owner === v.user.id) fail("invalid");
    await db
      .insert(schema.reports)
      .values({ reporterId: v.user.id, targetType: d.targetType, targetId: d.targetId, targetOwnerId: owner, reason: d.reason, details: d.details || null })
      .onConflictDoNothing();
    return null;
  });
}

export async function appealAction(input: { actionId: string; text: string }) {
  return run(z.object({ actionId: uuid, text: z.string().trim().min(10, "reason_required").max(1000) }), input, async (d) => {
    // Suspended members can appeal too, so this only needs a signed-in user.
    const v = await getViewer();
    if (!v) fail("unauthenticated");
    const res = await db
      .update(schema.moderationActions)
      .set({ appealText: d.text, appealedAt: new Date() })
      .where(
        and(
          eq(schema.moderationActions.id, d.actionId),
          eq(schema.moderationActions.subjectUserId, v.user.id),
        ),
      )
      .returning({ id: schema.moderationActions.id });
    if (!res.length) fail("not_found");
    return null;
  });
}
