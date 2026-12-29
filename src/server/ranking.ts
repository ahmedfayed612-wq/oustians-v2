import "server-only";
import { and, desc, eq, gt, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { activeMember, canSeeAuthor } from "./graph";

/**
 * How Oustians decides what comes first. The full explanation is in
 * docs/algorithm. All numbers here are product choices, not laws.
 *
 *   score = 1 + 3·closeness + 1·relevance + 1.5·engagement − 0.5·full days old
 */
export const RANKING = {
  closeness: 3,
  relevance: 1,
  engagement: 1.5,
  /** Subtracted once for every full 24 hours since posting. */
  perDay: 0.5,
  windowDays: 7,
  maxInARow: 2,
  /** Places on each page of 20 kept for posts few people have seen (counted from 0). */
  newVoiceSlots: [5, 15],
  newVoiceViews: 20,
  sessionSize: 200,
  sessionMinutes: 30,
  viewDays: 30,
  /** How old the shared reaction, comment and view counts may be. */
  statsSeconds: 30,
} as const;

type Executor = typeof db | Tx;
export type Ranked = { id: string; authorId: string; score: number; views: number };

/**
 * CTE `points(who, pts)`: how much `me` interacted with each person, fading
 * with a 30-day half-life. Only things `me` did count, and message text is
 * never read. closeness = pts / (pts + 10).
 */
export function pointsCte(me: string, at: SQL = sql`now()`) {
  return sql`actions as (
    select tp.author_id as who, 1.0::float8 as pts, r.created_at as at
    from reactions r join posts tp on tp.id = r.target_id
    where r.user_id = ${me}::uuid and r.target_type = 'post' and r.created_at > ${at} - interval '180 days'
    union all
    select tp.author_id, 3.0, cm.created_at
    from comments cm join posts tp on tp.id = cm.post_id
    where cm.author_id = ${me}::uuid and cm.deleted_at is null and cm.created_at > ${at} - interval '180 days'
    union all
    select case when v.user_low = ${me}::uuid then v.user_high else v.user_low end, 5.0, max(m.created_at)
    from messages m join conversations v on v.id = m.conversation_id
    where m.sender_id = ${me}::uuid and v.group_id is null and m.created_at > ${at} - interval '180 days'
    group by 1, (m.created_at at time zone 'Africa/Cairo')::date
  ),
  points as (
    select who, sum(pts * power(0.5::float8, extract(epoch from ${at} - at)::float8 / (30 * 86400))) as pts
    from actions where who <> ${me}::uuid group by who
  )`;
}

/** SQL: 0 to 1 from a nullable points column. */
export const closenessOf = (pts: SQL) => sql`(coalesce(${pts}, 0) / (coalesce(${pts}, 0) + 10))`;

/** SQL: same faculty and same year, half a point each. A hidden or empty field adds nothing. */
export const relevanceOf = (person: SQL, viewer: SQL) => sql`(
  0.5 * coalesce(not ${person}.hide_faculty and ${person}.faculty = ${viewer}.faculty, false)::int
  + 0.5 * coalesce(not ${person}.hide_year and ${person}.graduation_year = ${viewer}.graduation_year, false)::int)`;

let nextCount = 0;

/**
 * Counts who engaged with and who saw each post of the last week, into
 * post_stats. The answer is the same for every reader, so it is worked out once
 * for everybody rather than on every visit. Whoever comes first after the
 * counts get old does it; the others carry on with the previous ones.
 */
export async function countPostStats(campusId: string, force = false) {
  if (!force && Date.now() < nextCount) return;
  nextCount = Date.now() + RANKING.statsSeconds * 1000;
  const { rows } = await db.execute(sql`
    insert into post_stats_runs as r (campus_id, counted_at) values (${campusId}::uuid, now())
    on conflict (campus_id) do update set counted_at = excluded.counted_at
      where ${force} or r.counted_at < now() - make_interval(secs => ${RANKING.statsSeconds}::int)
    returning 1`);
  if (!rows.length) return; // another copy of the server just did
  await db.execute(sql`
    with recent as materialized (
      select id, author_id from posts
      where campus_id = ${campusId}::uuid and created_at > now() - make_interval(days => ${RANKING.windowDays}::int + 1) and deleted_at is null
    ),
    engagement as (
      select e.post_id, count(*)::int as n from (
        select r.target_id as post_id, r.user_id from recent p join reactions r on r.target_type = 'post' and r.target_id = p.id where r.user_id <> p.author_id
        union
        select cm.post_id, cm.author_id from recent p join comments cm on cm.post_id = p.id
        where cm.deleted_at is null and cm.hidden_at is null and cm.author_id <> p.author_id
      ) e group by e.post_id
    ),
    seen_by as (
      select pv.post_id, count(*)::int as n from recent p join post_views pv on pv.post_id = p.id where pv.viewer_id <> p.author_id group by pv.post_id
    )
    insert into post_stats as s (post_id, engaged, views)
    select p.id, coalesce(e.n, 0), coalesce(v.n, 0) from recent p left join engagement e on e.post_id = p.id left join seen_by v on v.post_id = p.id
    order by p.id
    on conflict (post_id) do update set engaged = excluded.engaged, views = excluded.views
      where (s.engaged, s.views) is distinct from (excluded.engaged, excluded.views)`);
}

/** Scores every post from the last week that `me` may see and hasn't seen yet. A given `at` also counts everything afresh. */
export async function rankPosts(me: string, campusId: string, opts: { at?: Date; tx?: Executor } = {}): Promise<Ranked[]> {
  await countPostStats(campusId, Boolean(opts.at));
  const at = opts.at ? sql`${opts.at.toISOString()}::timestamptz` : sql`now()`;
  const { rows } = await (opts.tx ?? db).execute<{ id: string; author_id: string; score: number; views: number }>(sql`
    with viewer as (select faculty, graduation_year from profiles where user_id = ${me}::uuid),
    ${pointsCte(me, at)},
    blocked as (
      select blocked_id as id from blocks where blocker_id = ${me}::uuid union select blocker_id from blocks where blocked_id = ${me}::uuid
    ),
    friends as (
      select user_high as id from connections where user_low = ${me}::uuid and status = 'accepted'
      union all select user_low from connections where user_high = ${me}::uuid and status = 'accepted'
    ),
    -- The rule of canSeeAuthor(), worked out for all authors together.
    authors as materialized (
      select p.user_id, p.faculty, p.graduation_year, p.hide_faculty, p.hide_year from profiles p
      where ${activeMember} and p.user_id <> ${me}::uuid
        and (not p.is_private or p.user_id in (select id from friends))
        and p.user_id not in (select id from blocked)
        and p.user_id not in (select muted_id from mutes where muter_id = ${me}::uuid)
    ),
    candidates as materialized (
      select post.id, post.author_id, post.created_at
      from posts post
      where post.campus_id = ${campusId}::uuid
        and post.created_at > ${at} - make_interval(days => ${RANKING.windowDays}::int) and post.created_at <= ${at}
        and post.deleted_at is null and post.hidden_at is null
        and post.author_id in (select user_id from authors)
        and not exists (select 1 from post_views pv where pv.viewer_id = ${me}::uuid and pv.post_id = post.id)
    ),
    counted as (
      select ca.*, coalesce(ps.engaged, 0) as engaged, coalesce(ps.views, 0) as views,
        ${closenessOf(sql`pt.pts`)} as closeness,
        ${relevanceOf(sql`a`, sql`viewer`)} as relevance
      from candidates ca
      cross join viewer
      join authors a on a.user_id = ca.author_id
      left join points pt on pt.who = ca.author_id
      left join post_stats ps on ps.post_id = ca.id
    )
    select id, author_id, views::int as views,
      (1 + ${RANKING.closeness}::float8 * closeness
         + ${RANKING.relevance}::float8 * relevance
         + ${RANKING.engagement}::float8 * least(1, greatest(0, ((engaged + 1.0) / (greatest(views, engaged) + 20) - 0.05) / 0.30))
         - ${RANKING.perDay}::float8 * floor(extract(epoch from ${at} - created_at) / 86400))::float8 as score
    from counted
    order by score desc, created_at desc, id desc
    limit 1000`);
  return rows.map((r) => ({ id: r.id, authorId: r.author_id, score: Number(r.score), views: Number(r.views) }));
}

/**
 * Turns a ranked list into a feed: never more than two posts in a row by one
 * author, and two places per page for posts few people have seen.
 */
export function arrange<T extends { authorId: string; views: number }>(ranked: T[], pageSize = 20): T[] {
  const queue = [...ranked];
  const out: T[] = [];
  while (queue.length && out.length < RANKING.sessionSize) {
    const tail = out.slice(-RANKING.maxInARow);
    const run = tail.length === RANKING.maxInARow && tail.every((p) => p.authorId === tail[0].authorId) ? tail[0].authorId : null;
    let pick = -1;
    if ((RANKING.newVoiceSlots as readonly number[]).includes(out.length % pageSize)) {
      queue.forEach((p, i) => {
        if (p.views < RANKING.newVoiceViews && p.authorId !== run && (pick < 0 || p.views < queue[pick].views)) pick = i;
      });
    }
    if (pick < 0) pick = queue.findIndex((p) => p.authorId !== run);
    if (pick < 0) pick = 0; // only one author left
    out.push(queue.splice(pick, 1)[0]);
  }
  return out;
}

const visiblePost = (me: string, campusId: string) =>
  and(
    eq(schema.posts.campusId, campusId),
    isNull(schema.posts.deletedAt),
    isNull(schema.posts.hiddenAt),
    canSeeAuthor(me, schema.posts.authorId),
    sql`not exists (select 1 from mutes mu where mu.muter_id = ${me} and mu.muted_id = ${schema.posts.authorId})`,
  );

/**
 * Starts a For you visit and saves its order. On top: the pinned post if there
 * is one, then anything you posted in the last hour, so a new post never seems lost.
 */
export async function startFeedSession(me: string, campusId: string) {
  const [ranked, pinned, mine] = await Promise.all([
    rankPosts(me, campusId),
    db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(and(visiblePost(me, campusId), gt(schema.posts.pinnedUntil, sql`now()`)))
      .orderBy(desc(schema.posts.pinnedUntil))
      .limit(1),
    db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(and(visiblePost(me, campusId), eq(schema.posts.authorId, me), gt(schema.posts.createdAt, sql`now() - interval '1 hour'`)))
      .orderBy(desc(schema.posts.createdAt)),
  ]);
  const ids = [...new Set([...pinned, ...mine, ...arrange(ranked)].map((p) => p.id))];
  if (!ids.length) return { id: null, ids, hasRanked: false };
  await db
    .delete(schema.feedSessions)
    .where(and(eq(schema.feedSessions.viewerId, me), sql`${schema.feedSessions.createdAt} < now() - make_interval(mins => ${RANKING.sessionMinutes}::int)`));
  const [s] = await db.insert(schema.feedSessions).values({ viewerId: me, postIds: ids }).returning({ id: schema.feedSessions.id });
  return { id: s.id, ids, hasRanked: ranked.length > 0 };
}

/** The saved order, only for the member it was made for. */
export async function feedSessionIds(me: string, sessionId: string): Promise<string[] | null> {
  const [s] = await db
    .select({ ids: schema.feedSessions.postIds })
    .from(schema.feedSessions)
    .where(and(eq(schema.feedSessions.id, sessionId), eq(schema.feedSessions.viewerId, me)));
  return s?.ids ?? null;
}

/** Posts from a saved order that are still visible to `me`, in that order. */
export async function visibleInOrder(me: string, campusId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db
    .select()
    .from(schema.posts)
    .where(and(inArray(schema.posts.id, ids), visiblePost(me, campusId)));
  const by = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => by.get(id) ?? []);
}

/** Remembers that `me` saw these posts. Own posts and posts `me` can't see are ignored. */
export async function recordViews(me: string, campusId: string, ids: string[]) {
  if (!ids.length) return;
  const seen = await db
    .select({ id: schema.posts.id })
    .from(schema.posts)
    .where(and(inArray(schema.posts.id, ids), visiblePost(me, campusId), sql`${schema.posts.authorId} <> ${me}`));
  if (seen.length)
    await db
      .insert(schema.postViews)
      .values(seen.map((p) => ({ postId: p.id, viewerId: me })))
      .onConflictDoNothing();
  await db
    .delete(schema.postViews)
    .where(and(eq(schema.postViews.viewerId, me), sql`${schema.postViews.firstSeenAt} < now() - make_interval(days => ${RANKING.viewDays}::int)`));
}
