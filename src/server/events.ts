import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { blockedEitherWay } from "./graph";
import { getAuthors, type AuthorDTO } from "./feed";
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
  opts: { category?: string; scope?: "upcoming" | "mine" | "past"; limit?: number; isAdmin?: boolean } = {},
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
      ),
    )
    .orderBy(
      ...(scope === "past" ? [desc(schema.events.startsAt)] : [desc(schema.events.isPinned), asc(schema.events.startsAt)]),
    )
    .limit(opts.limit ?? 50);
  return hydrateEvents(me, rows, opts.isAdmin);
}

export async function getEvent(me: string, id: string, isAdmin = false) {
  const rows = await db
    .select()
    .from(schema.events)
    .where(and(eq(schema.events.id, id), isNull(schema.events.hiddenAt), sql`not ${blockedEitherWay(me, schema.events.creatorId)}`));
  return (await hydrateEvents(me, rows, isAdmin))[0] ?? null;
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
