"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { areConnected } from "@/server/graph";
import { activeGroup } from "@/server/groups";
import { notify } from "@/server/notify";

const uuid = z.string().uuid();
const M = schema.presentationGroupMembers;

export async function createGroupAction(input: { title: string; subject: string; deadline?: string | null }) {
  return run(
    z.object({ title: z.string().trim().min(2, "name_short").max(120), subject: z.string().trim().min(2, "invalid").max(80), deadline: z.string().datetime().nullish() }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "group");
      const id = await db.transaction(async (tx) => {
        const [g] = await tx
          .insert(schema.presentationGroups)
          .values({ campusId: v.campus.id, ownerId: v.user.id, title: d.title, subject: d.subject, deadline: d.deadline ? new Date(d.deadline) : null })
          .returning({ id: schema.presentationGroups.id });
        await tx.insert(M).values({ groupId: g.id, userId: v.user.id, status: "active", respondedAt: new Date() });
        return g.id;
      });
      revalidatePath("/groups");
      return { id };
    },
  );
}

/** Owner invites accepted connections. Capacity (owner + 10) is enforced by a trigger under a row lock. */
export async function inviteToGroupAction(input: { groupId: string; userIds: string[] }) {
  return run(z.object({ groupId: uuid, userIds: z.array(uuid).min(1).max(10) }), input, async (d) => {
    const v = await memberOrThrow();
    await limit(v.user.id, "groupInvite", d.userIds.length);
    const g = await activeGroup(d.groupId);
    if (!g || g.ownerId !== v.user.id) fail("forbidden");
    for (const uid of d.userIds) if (!(await areConnected(v.user.id, uid))) fail("not_connected");
    await db.transaction(async (tx) => {
      for (const uid of d.userIds) {
        await tx
          .insert(M)
          .values({ groupId: d.groupId, userId: uid, status: "invited", invitedBy: v.user.id })
          .onConflictDoUpdate({ target: [M.groupId, M.userId], set: { status: "invited", invitedBy: v.user.id, createdAt: new Date(), respondedAt: null } });
        await notify({ userId: uid, actorId: v.user.id, kind: "group_invite", entityId: d.groupId, data: { title: g.title } }, tx);
      }
    });
    revalidatePath(`/groups/${d.groupId}`);
    return null;
  });
}

export async function respondGroupAction(input: { groupId: string; accept: boolean }) {
  return run(z.object({ groupId: uuid, accept: z.boolean() }), input, async (d) => {
    const v = await memberOrThrow();
    const g = await activeGroup(d.groupId);
    if (!g) fail("not_found");
    const res = await db
      .update(M)
      .set({ status: d.accept ? "active" : "declined", respondedAt: new Date() })
      .where(and(eq(M.groupId, d.groupId), eq(M.userId, v.user.id), eq(M.status, "invited")))
      .returning({ u: M.userId });
    if (!res.length) fail("not_found");
    if (d.accept) await notify({ userId: g.ownerId, actorId: v.user.id, kind: "group_joined", entityId: d.groupId, data: { title: g.title } });
    revalidatePath("/groups");
    return null;
  });
}

export async function leaveGroupAction(groupId: string) {
  return run(uuid, groupId, async (id) => {
    const v = await memberOrThrow();
    const g = await activeGroup(id);
    if (!g) fail("not_found");
    if (g.ownerId === v.user.id) fail("owner_must_transfer");
    await db.update(M).set({ status: "left", respondedAt: new Date() }).where(and(eq(M.groupId, id), eq(M.userId, v.user.id)));
    revalidatePath("/groups");
    return null;
  });
}

export async function removeFromGroupAction(input: { groupId: string; userId: string }) {
  return run(z.object({ groupId: uuid, userId: uuid }), input, async (d) => {
    const v = await memberOrThrow();
    const g = await activeGroup(d.groupId);
    if (!g || g.ownerId !== v.user.id || d.userId === v.user.id) fail("forbidden");
    await db.update(M).set({ status: "left", respondedAt: new Date() }).where(and(eq(M.groupId, d.groupId), eq(M.userId, d.userId), inArray(M.status, ["invited", "active"])));
    revalidatePath(`/groups/${d.groupId}`);
    return null;
  });
}

export async function transferGroupAction(input: { groupId: string; userId: string }) {
  return run(z.object({ groupId: uuid, userId: uuid }), input, async (d) => {
    const v = await memberOrThrow();
    await db.transaction(async (tx) => {
      const [g] = await tx.select().from(schema.presentationGroups).where(eq(schema.presentationGroups.id, d.groupId)).for("update");
      if (!g || g.archivedAt || g.ownerId !== v.user.id) fail("forbidden");
      const [target] = await tx.select().from(M).where(and(eq(M.groupId, d.groupId), eq(M.userId, d.userId), eq(M.status, "active")));
      if (!target) fail("not_found");
      await tx.update(schema.presentationGroups).set({ ownerId: d.userId }).where(eq(schema.presentationGroups.id, d.groupId));
    });
    revalidatePath(`/groups/${d.groupId}`);
    return null;
  });
}

export async function archiveGroupAction(groupId: string) {
  return run(uuid, groupId, async (id) => {
    const v = await memberOrThrow();
    const res = await db
      .update(schema.presentationGroups)
      .set({ archivedAt: new Date() })
      .where(and(eq(schema.presentationGroups.id, id), eq(schema.presentationGroups.ownerId, v.user.id)))
      .returning({ id: schema.presentationGroups.id });
    if (!res.length) fail("forbidden");
    revalidatePath("/groups");
    return null;
  });
}
