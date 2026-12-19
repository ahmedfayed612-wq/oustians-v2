import "server-only";
import { eq, or, and, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Viewer } from "./viewer";

export type Progress = { avatar: boolean; bio: boolean; connections: number; posted: boolean; rsvp: boolean };

/** Onboarding checklist: photo, bio, three connections, a first post, an RSVP. Null once done or dismissed. */
export async function onboardingProgress(v: Viewer): Promise<Progress | null> {
  if (v.profile.onboardingDismissedAt) return null;
  const me = v.user.id;
  const [[c], [p], [r]] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.connections)
      .where(and(eq(schema.connections.status, "accepted"), or(eq(schema.connections.userLow, me), eq(schema.connections.userHigh, me)))),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.posts).where(eq(schema.posts.authorId, me)),
    db.select({ n: sql<number>`count(*)::int` }).from(schema.eventRsvps).where(eq(schema.eventRsvps.userId, me)),
  ]);
  const progress = { avatar: Boolean(v.profile.avatarKey), bio: Boolean(v.profile.bio), connections: c.n, posted: p.n > 0, rsvp: r.n > 0 };
  const done = progress.avatar && progress.bio && progress.connections >= 3 && progress.posted && progress.rsvp;
  return done ? null : progress;
}
