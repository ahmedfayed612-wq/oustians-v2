import "server-only";
import { and, asc, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { canSeeAuthor, connectedTo } from "./graph";
import { getAuthors, getCloseness, type AuthorDTO } from "./feed";
import { signMany } from "./storage";

export type StoryDTO = { id: string; url: string; width: number; height: number; createdAt: string; seen: boolean };
export type StoryGroup = { author: AuthorDTO; stories: StoryDTO[]; allSeen: boolean; mine: boolean };

/**
 * Live stories from you and your accepted connections. Expiry is checked on
 * every read (expires_at > now()), so an expired story can't be fetched by id.
 */
export async function getStoryGroups(me: string): Promise<StoryGroup[]> {
  const rows = await db
    .select({ s: schema.stories, seen: sql<boolean>`exists (select 1 from story_views v where v.story_id = ${schema.stories.id} and v.viewer_id = ${me})` })
    .from(schema.stories)
    .where(
      and(
        gt(schema.stories.expiresAt, sql`now()`),
        isNull(schema.stories.hiddenAt),
        isNull(schema.stories.purgedAt),
        sql`(${schema.stories.authorId} = ${me} or ${connectedTo(me, schema.stories.authorId)})`,
        canSeeAuthor(me, schema.stories.authorId),
      ),
    )
    .orderBy(asc(schema.stories.createdAt))
    .limit(500);
  const [authors, sign, closeness] = await Promise.all([
    getAuthors(rows.map((r) => r.s.authorId)),
    signMany(rows.map((r) => r.s.storageKey), 1800),
    rows.length ? getCloseness(me) : new Map<string, number>(),
  ]);
  const groups = new Map<string, StoryGroup>();
  for (const { s, seen } of rows) {
    const g = groups.get(s.authorId) ?? { author: authors.get(s.authorId)!, stories: [], allSeen: true, mine: s.authorId === me };
    g.stories.push({ id: s.id, url: sign(s.storageKey)!, width: s.width, height: s.height, createdAt: s.createdAt.toISOString(), seen });
    g.allSeen = g.allSeen && seen;
    groups.set(s.authorId, g);
  }
  // Yours first, then unseen, then the people you interact with most, then most recent.
  const near = (g: StoryGroup) => closeness.get(g.author.id) ?? 0;
  return [...groups.values()].sort((a, b) => {
    if (a.mine !== b.mine) return a.mine ? -1 : 1;
    if (a.allSeen !== b.allSeen) return a.allSeen ? 1 : -1;
    return (a.allSeen ? 0 : near(b) - near(a)) || b.stories.at(-1)!.createdAt.localeCompare(a.stories.at(-1)!.createdAt);
  });
}

export async function markStorySeen(me: string, storyId: string) {
  const [ok] = await db
    .select({ id: schema.stories.id })
    .from(schema.stories)
    .where(and(eq(schema.stories.id, storyId), gt(schema.stories.expiresAt, sql`now()`), canSeeAuthor(me, schema.stories.authorId)));
  if (!ok) return false;
  await db.insert(schema.storyViews).values({ storyId, viewerId: me }).onConflictDoNothing();
  return true;
}

export async function storyIdsVisible(me: string, ids: string[]) {
  if (!ids.length) return [];
  return db.select({ id: schema.stories.id }).from(schema.stories).where(and(inArray(schema.stories.id, ids), canSeeAuthor(me, schema.stories.authorId)));
}
