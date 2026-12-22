import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { blockedEitherWay } from "./graph";
import { closenessOf, pointsCte } from "./ranking";
import { getAuthors, type AuthorDTO } from "./feed";
import { matchesAll } from "./search";
import { signMany } from "./storage";

export const EVENT_CATEGORIES = ["academic", "social", "sports", "arts", "careers", "clubs", "volunteering", "other"] as const;

export type EventDTO = {
  id: string;
  title: string;
  description: string;
  category: string;
  place: string;
  coverUrl: string | null;
  startsAt: string;
  endsAt: string | null;
  capacity: number | null;
  isOfficial: boolean;
  isPinned: boolean;
  cancelled: boolean;
  goingCount: number;
  interestedCount: number;
  myRsvp: "going" | "interested" | null;
  creator: AuthorDTO;
  canEdit: boolean;
};

export async function listEvents(
  me: string,
  campusId: string,
  opts: { category?: string; scope?: "upcoming" | "foryou" | "mine" | "past"; limit?: number; isAdmin?: boolean } = {},
) {
  const scope = opts.scope ?? "upcoming";
  const rows = await db
    .select()
    .from(schema.events)
    .where(
      and(
        eq(schema.events.campusId, campusId),
        isNull(schema.events.hiddenAt),
        sql`not ${blockedEitherWay(me, schema.events.creatorId)}`,
        opts.category ? eq(schema.events.category, opts.category) : undefined,
        scope === "past"
          ? sql`coalesce(${schema.events.endsAt}, ${schema.events.startsAt} + interval '3 hours') < now()`
          : sql`coalesce(${schema.events.endsAt}, ${schema.events.startsAt} + interval '3 hours') >= now()`,
        scope === "mine"
          ? or(
              eq(schema.events.creatorId, me),
              sql`exists (select 1 from event_rsvps r where r.event_id = ${schema.events.id} and r.user_id = ${me})`,
            )
          : undefined,
        // No point suggesting what you can't join.
        scope === "foryou"
          ? sql`${schema.events.cancelledAt} is null and (${schema.events.capacity} is null or ${schema.events.goingCount} < ${schema.events.capacity})`
          : undefined,
      ),
    )
    .orderBy(
      ...(scope === "foryou" ? [desc(eventScore(me)), asc(schema.events.startsAt)] : scope === "past" ? [desc(schema.events.startsAt)] : [desc(schema.events.isPinned), asc(schema.events.startsAt)]),
    )
    .limit(opts.limit ?? 50);
  return hydrateEvents(me, rows, opts.isAdmin);
}

/**
 * SQL: friends going (up to 4), how close you are to the organizer and whether
 * they share your faculty, minus a little for each day until it starts.
 */
function eventScore(me: string) {
  const e = schema.events;
  return sql`(
    0.5 * least(4, (select count(*) from event_rsvps r join connections c
        on c.status = 'accepted' and c.user_low = least(r.user_id, ${me}::uuid) and c.user_high = greatest(r.user_id, ${me}::uuid)
        where r.event_id = ${e.id} and r.status = 'going' and r.user_id <> ${me}::uuid))
    + 1.5 * coalesce((with ${pointsCte(me)} select ${closenessOf(sql`pts`)} from points where who = ${e.creatorId}), 0)
    + 0.5 * (select count(*) from profiles o, profiles w where o.user_id = ${e.creatorId} and w.user_id = ${me}::uuid
        and o.user_id <> w.user_id and o.faculty = w.faculty and not o.hide_faculty and not o.is_private)
    - 0.1 * greatest(0, extract(epoch from ${e.startsAt} - now()) / 86400))`;
}

export async function getEvent(me: string, id: string, isAdmin = false) {
  const rows = await db
    .select()
    .from(schema.events)
    .where(and(eq(schema.events.id, id), isNull(schema.events.hiddenAt), sql`not ${blockedEitherWay(me, schema.events.creatorId)}`));
  return (await hydrateEvents(me, rows, isAdmin))[0] ?? null;
}

/** Coming events first, soonest first, then past ones. */
export async function searchEvents(me: string, campusId: string, q: string, limit = 30) {
  const e = schema.events;
  const match = matchesAll(q, sql`fold_name(${e.title} || ' ' || ${e.place} || ' ' || ${e.description})`);
  if (!match) return [];
  const over = sql`coalesce(${e.endsAt}, ${e.startsAt} + interval '3 hours') < now()`;
  const rows = await db
    .select()
    .from(e)
    .where(and(eq(e.campusId, campusId), isNull(e.hiddenAt), match, sql`not ${blockedEitherWay(me, e.creatorId)}`))
    .orderBy(over, sql`abs(extract(epoch from ${e.startsAt} - now()))`)
    .limit(limit);
  return hydrateEvents(me, rows);
}

async function hydrateEvents(me: string, rows: (typeof schema.events.$inferSelect)[], isAdmin = false): Promise<EventDTO[]> {
  if (!rows.length) return [];
  const [creators, sign, rsvps] = await Promise.all([
    getAuthors(rows.map((r) => r.creatorId)),
    signMany(rows.map((r) => r.coverKey)),
    db
      .select()
      .from(schema.eventRsvps)
      .where(and(eq(schema.eventRsvps.userId, me), inArray(schema.eventRsvps.eventId, rows.map((r) => r.id)))),
  ]);
  return rows.map((e) => ({
    id: e.id,
    title: e.title,
    description: e.description,
    category: e.category,
    place: e.place,
    coverUrl: sign(e.coverKey),
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    capacity: e.capacity,
    isOfficial: e.isOfficial,
    isPinned: e.isPinned,
    cancelled: Boolean(e.cancelledAt),
    goingCount: e.goingCount,
    interestedCount: e.interestedCount,
    myRsvp: rsvps.find((r) => r.eventId === e.id)?.status ?? null,
    creator: creators.get(e.creatorId)!,
    canEdit: e.creatorId === me || isAdmin,
  }));
}

export async function eventAttendees(me: string, eventId: string, limit = 12) {
  const rows = await db
    .select({ userId: schema.eventRsvps.userId })
    .from(schema.eventRsvps)
    .where(
      and(
        eq(schema.eventRsvps.eventId, eventId),
        eq(schema.eventRsvps.status, "going"),
        sql`not ${blockedEitherWay(me, schema.eventRsvps.userId)}`,
      ),
    )
    .orderBy(asc(schema.eventRsvps.createdAt))
    .limit(limit);
  const a = await getAuthors(rows.map((r) => r.userId));
  return rows.map((r) => a.get(r.userId)!).filter(Boolean);
}

export async function upcomingCount(campusId: string) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.events)
    .where(and(eq(schema.events.campusId, campusId), gt(schema.events.startsAt, sql`now()`), isNull(schema.events.cancelledAt)));
  return r?.n ?? 0;
}
