"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { ownsKey } from "@/server/storage";
import { EVENT_CATEGORIES } from "@/server/events";
import { notify } from "@/server/notify";
import { audit } from "@/server/audit";

const eventSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z.string().trim().min(3, "name_short").max(120),
    description: z.string().trim().max(4000).default(""),
    category: z.enum(EVENT_CATEGORIES),
    place: z.string().trim().min(2, "invalid").max(160),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date().nullable().optional(),
    capacity: z.number().int().positive().max(100000).nullable().optional(),
    coverKey: z.string().max(200).nullable().optional(),
    isOfficial: z.boolean().default(false),
    isPinned: z.boolean().default(false),
  })
  .refine((d) => !d.endsAt || d.endsAt > d.startsAt, { message: "invalid", path: ["endsAt"] });

export async function saveEventAction(input: z.input<typeof eventSchema>) {
  return run(eventSchema, input, async (d) => {
    const v = await memberOrThrow();
    const p = v.profile;
    // D-07: official status is a separate, server-granted permission.
    const mayOfficial = p.canCreateOfficialEvents || p.isAdmin;
    if ((d.isOfficial || d.isPinned) && !mayOfficial) fail("official_not_allowed");
    if (d.coverKey && !ownsKey(d.coverKey, "event", v.user.id) && !d.id) fail("forbidden");
    if (!d.id && d.startsAt < new Date(Date.now() - 3600000)) fail("invalid");
    const values = {
      title: d.title,
      description: d.description,
      category: d.category,
      place: d.place,
      startsAt: d.startsAt,
      endsAt: d.endsAt ?? null,
      capacity: d.capacity ?? null,
      isOfficial: d.isOfficial && mayOfficial,
      isPinned: d.isPinned && mayOfficial,
      ...(d.coverKey !== undefined ? { coverKey: d.coverKey } : {}),
    };
    if (d.id) {
      const res = await db.transaction(async (tx) => {
        const [e] = await tx.select().from(schema.events).where(eq(schema.events.id, d.id!)).for("update");
        if (!e || (e.creatorId !== v.user.id && !p.isAdmin)) fail("forbidden");
        if (d.coverKey && d.coverKey !== e.coverKey && !ownsKey(d.coverKey, "event", v.user.id)) fail("forbidden");
        await tx.update(schema.events).set(values).where(eq(schema.events.id, d.id!));
        if (e.creatorId !== v.user.id) await audit({ actorId: v.user.id, action: "event.admin_edit", targetType: "event", targetId: e.id }, tx);
        const changedTime = e.startsAt.getTime() !== d.startsAt.getTime() || e.place !== d.place;
        if (changedTime) {
          const attendees = await tx.select({ u: schema.eventRsvps.userId }).from(schema.eventRsvps).where(eq(schema.eventRsvps.eventId, e.id));
          for (const a of attendees) await notify({ userId: a.u, actorId: v.user.id, kind: "event_update", entityId: e.id, data: { title: d.title } }, tx);
        }
        return e.id;
      });
      revalidatePath("/events");
      return { id: res };
    }
    await limit(v.user.id, "event");
    const [e] = await db
      .insert(schema.events)
      .values({ ...values, campusId: v.campus.id, creatorId: v.user.id })
      .returning({ id: schema.events.id });
    revalidatePath("/events");
    return { id: e.id };
  });
}

export async function cancelEventAction(eventId: string) {
  return run(z.string().uuid(), eventId, async (id) => {
    const v = await memberOrThrow();
    await db.transaction(async (tx) => {
      const [e] = await tx.select().from(schema.events).where(eq(schema.events.id, id)).for("update");
      if (!e || (e.creatorId !== v.user.id && !v.profile.isAdmin)) fail("forbidden");
      await tx.update(schema.events).set({ cancelledAt: new Date() }).where(eq(schema.events.id, id));
      const attendees = await tx.select({ u: schema.eventRsvps.userId }).from(schema.eventRsvps).where(eq(schema.eventRsvps.eventId, id));
      for (const a of attendees) await notify({ userId: a.u, actorId: v.user.id, kind: "event_update", entityId: id, data: { title: e.title, cancelled: 1 } }, tx);
    });
    revalidatePath("/events");
    return null;
  });
}

/** Going / interested / none. Capacity is enforced by a trigger under a row lock. */
export async function rsvpAction(input: { eventId: string; status: "going" | "interested" | null }) {
  return run(z.object({ eventId: z.string().uuid(), status: z.enum(["going", "interested"]).nullable() }), input, async (d) => {
    const v = await memberOrThrow();
    const [e] = await db
      .select({ id: schema.events.id })
      .from(schema.events)
      .where(and(eq(schema.events.id, d.eventId), isNull(schema.events.hiddenAt), isNull(schema.events.cancelledAt)));
    if (!e) fail("not_found");
    if (d.status === null) {
      await db.delete(schema.eventRsvps).where(and(eq(schema.eventRsvps.eventId, d.eventId), eq(schema.eventRsvps.userId, v.user.id)));
    } else {
      await db
        .insert(schema.eventRsvps)
        .values({ eventId: d.eventId, userId: v.user.id, status: d.status })
        .onConflictDoUpdate({ target: [schema.eventRsvps.eventId, schema.eventRsvps.userId], set: { status: d.status } });
    }
    const [after] = await db
      .select({ going: schema.events.goingCount, interested: schema.events.interestedCount })
      .from(schema.events)
      .where(eq(schema.events.id, d.eventId));
    return after;
  });
}
