import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { canSeeAuthor } from "./graph";
import { closenessOf, feedSessionIds, pointsCte, relevanceOf, startFeedSession, visibleInOrder } from "./ranking";
import { matchesAll } from "./search";
import { signMany } from "./storage";

export type ReactionKind = (typeof schema.reactionKind.enumValues)[number];

export type AuthorDTO = {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string | null;
  verified: boolean;
  organizer: boolean;
  accountType: "student" | "faculty" | "staff";
};

export type PollDTO = {
  endsAt: string;
  closed: boolean;
  total: number;
  myOption: string | null;
  /** `votes` is null until you vote, unless it is your poll or voting is over. */
  options: { id: string; label: string; votes: number | null }[];
};

export type PostDTO = {
  id: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
  author: AuthorDTO;
  media: { id: string; url: string; width: number; height: number; blur: string | null; alt: string | null }[];
  poll: PollDTO | null;
  reactionCount: number;
  commentCount: number;
  myReaction: ReactionKind | null;
  reactionBreakdown: Partial<Record<ReactionKind, number>>;
  mine: boolean;
  pinned: boolean;
  canPin: boolean;
};

export const PAGE_SIZE = 20;

type Cursor = { at: string; id: string } | null;
export const encodeCursor = (c: { at: Date; id: string }) => Buffer.from(`${c.at.toISOString()}|${c.id}`).toString("base64url");
export function decodeCursor(s?: string | null): Cursor {
  if (!s) return null;
  try {
    const [at, id] = Buffer.from(s, "base64url").toString().split("|");
    if (!at || !id || Number.isNaN(Date.parse(at))) return null;
    return { at, id };
  } catch {
    return null;
  }
}

/**
 * Chronological campus feed, newest first, cursor-paginated. Applies
 * visibility (private accounts, blocks), moderation and mutes in SQL.
 */
export async function getFeed(me: string, campusId: string, cursor: string | null, authorId?: string, newerThan?: string) {
  const c = decodeCursor(cursor);
  const rows = await db
    .select()
    .from(schema.posts)
    .where(
      and(
        eq(schema.posts.campusId, campusId),
        isNull(schema.posts.deletedAt),
        isNull(schema.posts.hiddenAt),
        authorId ? eq(schema.posts.authorId, authorId) : undefined,
        canSeeAuthor(me, schema.posts.authorId),
        authorId
          ? undefined
          : sql`not exists (select 1 from mutes m where m.muter_id = ${me} and m.muted_id = ${schema.posts.authorId})`,
        c
          ? or(
              lt(schema.posts.createdAt, new Date(c.at)),
              and(eq(schema.posts.createdAt, new Date(c.at)), lt(schema.posts.id, c.id)),
            )
          : undefined,
        newerThan ? gt(schema.posts.createdAt, new Date(newerThan)) : undefined,
      ),
    )
    .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(PAGE_SIZE + 1);
  const page = rows.slice(0, PAGE_SIZE);
  const last = page[page.length - 1];
  return {
    posts: await hydratePosts(me, page),
    nextCursor: rows.length > PAGE_SIZE && last ? encodeCursor({ at: last.createdAt, id: last.id }) : null,
  };
}

const FOR_YOU = /^fy\.([0-9a-f-]{36})\.(\d{1,4})$/;

/**
 * Ranked campus feed (see ranking.ts). The first call scores and saves the
 * order; later calls read the next 20 from it, checking privacy again.
 */
export async function getForYou(me: string, campusId: string, cursor: string | null) {
  let id: string | null;
  let ids: string[] | null;
  let offset = 0;
  let caughtUp = false;
  if (cursor) {
    const m = FOR_YOU.exec(cursor);
    id = m?.[1] ?? null;
    offset = Number(m?.[2] ?? 0);
    ids = id ? await feedSessionIds(me, id) : null;
  } else {
    const s = await startFeedSession(me, campusId);
    id = s.id;
    ids = s.ids;
    caughtUp = !s.hasRanked;
  }
  if (!id || !ids) return { posts: [] as PostDTO[], nextCursor: null, caughtUp };
  const next = offset + PAGE_SIZE;
  const rows = await visibleInOrder(me, campusId, ids.slice(offset, next));
  return { posts: await hydratePosts(me, rows), nextCursor: next < ids.length ? `fy.${id}.${next}` : null, caughtUp };
}

export const isForYouCursor = (c: string | null) => Boolean(c && FOR_YOU.test(c));

export async function getPost(me: string, postId: string) {
  const rows = await db
    .select()
    .from(schema.posts)
    .where(
      and(eq(schema.posts.id, postId), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt), canSeeAuthor(me, schema.posts.authorId)),
    );
  return (await hydratePosts(me, rows))[0] ?? null;
}

/** Newest first. Every word must appear; private accounts and blocks apply as everywhere else. */
export async function searchPosts(me: string, campusId: string, q: string, limit = 30) {
  const match = matchesAll(q, sql`fold_name(${schema.posts.body})`);
  if (!match) return [];
  const rows = await db
    .select()
    .from(schema.posts)
    .where(and(eq(schema.posts.campusId, campusId), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt), match, canSeeAuthor(me, schema.posts.authorId)))
    .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
    .limit(limit);
  return hydratePosts(me, rows);
}

async function getPolls(me: string, posts: { id: string; authorId: string }[]): Promise<Map<string, PollDTO>> {
  const ids = posts.map((p) => p.id);
  const polls = await db.select({ postId: schema.polls.postId, endsAt: schema.polls.endsAt }).from(schema.polls).where(inArray(schema.polls.postId, ids));
  if (!polls.length) return new Map();
  const pollIds = polls.map((p) => p.postId);
  const [options, mine] = await Promise.all([
    db
      .select({ id: schema.pollOptions.id, postId: schema.pollOptions.postId, label: schema.pollOptions.label, votes: sql<number>`(select count(*)::int from poll_votes v where v.option_id = ${schema.pollOptions.id})` })
      .from(schema.pollOptions)
      .where(inArray(schema.pollOptions.postId, pollIds))
      .orderBy(asc(schema.pollOptions.position)),
    db
      .select({ postId: schema.pollVotes.postId, optionId: schema.pollVotes.optionId })
      .from(schema.pollVotes)
      .where(and(eq(schema.pollVotes.userId, me), inArray(schema.pollVotes.postId, pollIds))),
  ]);
  const now = new Date();
  return new Map(
    polls.map((p) => {
      const opts = options.filter((o) => o.postId === p.postId);
      const myOption = mine.find((v) => v.postId === p.postId)?.optionId ?? null;
      const closed = p.endsAt <= now;
      const open = closed || myOption !== null || posts.find((x) => x.id === p.postId)?.authorId === me;
      return [
        p.postId,
        {
          endsAt: p.endsAt.toISOString(),
          closed,
          total: opts.reduce((n, o) => n + o.votes, 0),
          myOption,
          options: opts.map((o) => ({ id: o.id, label: o.label, votes: open ? o.votes : null })),
        },
      ];
    }),
  );
}

export async function getAuthors(ids: string[]): Promise<Map<string, AuthorDTO>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const ps = await db.select().from(schema.profiles).where(inArray(schema.profiles.userId, unique));
  const sign = await signMany(ps.map((p) => p.avatarKey));
  return new Map(
    ps.map((p) => [
      p.userId,
      {
        id: p.userId,
        name: p.displayName ?? "",
        handle: p.handle ?? "",
        avatarUrl: sign(p.avatarKey),
        verified: (p.accountType !== "student" && p.roleVerified) || p.isVerifiedOrganizer,
        organizer: p.isVerifiedOrganizer,
        accountType: p.accountType,
      },
    ]),
  );
}

async function hydratePosts(me: string, posts: (typeof schema.posts.$inferSelect)[]): Promise<PostDTO[]> {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id);
  const [authors, polls, media, mine, breakdown, [viewer]] = await Promise.all([
    getAuthors(posts.map((p) => p.authorId)),
    getPolls(me, posts),
    db.select().from(schema.postMedia).where(inArray(schema.postMedia.postId, ids)).orderBy(asc(schema.postMedia.position)),
    db
      .select({ targetId: schema.reactions.targetId, kind: schema.reactions.kind })
      .from(schema.reactions)
      .where(and(eq(schema.reactions.userId, me), eq(schema.reactions.targetType, "post"), inArray(schema.reactions.targetId, ids))),
    db
      .select({ targetId: schema.reactions.targetId, kind: schema.reactions.kind, n: sql<number>`count(*)::int` })
      .from(schema.reactions)
      .where(and(eq(schema.reactions.targetType, "post"), inArray(schema.reactions.targetId, ids)))
      .groupBy(schema.reactions.targetId, schema.reactions.kind),
    db.select({ isAdmin: schema.profiles.isAdmin }).from(schema.profiles).where(eq(schema.profiles.userId, me)),
  ]);
  const now = new Date();
  const sign = await signMany(media.map((m) => m.storageKey));
  return posts.map((p) => ({
    id: p.id,
    body: p.body,
    createdAt: p.createdAt.toISOString(),
    editedAt: p.editedAt?.toISOString() ?? null,
    author: authors.get(p.authorId)!,
    poll: polls.get(p.id) ?? null,
    media: media
      .filter((m) => m.postId === p.id)
      .map((m) => ({ id: m.id, url: sign(m.storageKey)!, width: m.width, height: m.height, blur: m.blurDataUrl, alt: m.alt })),
    reactionCount: p.reactionCount,
    commentCount: p.commentCount,
    myReaction: mine.find((r) => r.targetId === p.id)?.kind ?? null,
    reactionBreakdown: Object.fromEntries(breakdown.filter((b) => b.targetId === p.id).map((b) => [b.kind, b.n])),
    mine: p.authorId === me,
    pinned: Boolean(p.pinnedUntil && p.pinnedUntil > now),
    canPin: Boolean(viewer?.isAdmin),
  }));
}

export type CommentDTO = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  author: AuthorDTO;
  reactionCount: number;
  myReaction: ReactionKind | null;
  mine: boolean;
  deleted: boolean;
};

export async function getComments(me: string, postId: string): Promise<CommentDTO[]> {
  const rows = await db
    .select()
    .from(schema.comments)
    .where(
      and(
        eq(schema.comments.postId, postId),
        isNull(schema.comments.hiddenAt),
        sql`not exists (select 1 from blocks b where (b.blocker_id = ${me} and b.blocked_id = ${schema.comments.authorId}) or (b.blocker_id = ${schema.comments.authorId} and b.blocked_id = ${me}))`,
      ),
    )
    .orderBy(asc(schema.comments.createdAt))
    .limit(300);
  const [authors, mine] = await Promise.all([
    getAuthors(rows.map((r) => r.authorId)),
    rows.length
      ? db
          .select({ targetId: schema.reactions.targetId, kind: schema.reactions.kind })
          .from(schema.reactions)
          .where(
            and(
              eq(schema.reactions.userId, me),
              eq(schema.reactions.targetType, "comment"),
              inArray(
                schema.reactions.targetId,
                rows.map((r) => r.id),
              ),
            ),
          )
      : Promise.resolve([]),
  ]);
  return rows
    .filter((r) => !r.deletedAt || rows.some((x) => x.parentId === r.id && !x.deletedAt)) // keep a tombstone only if it has replies
    .map((r) => ({
      id: r.id,
      parentId: r.parentId,
      body: r.deletedAt ? "" : r.body,
      createdAt: r.createdAt.toISOString(),
      author: authors.get(r.authorId)!,
      reactionCount: r.reactionCount,
      myReaction: mine.find((m) => m.targetId === r.id)?.kind ?? null,
      mine: r.authorId === me,
      deleted: Boolean(r.deletedAt),
    }));
}

/**
 * People you may know. A shared friend counts more when they have few
 * connections (Adamic–Adar), then shared groups, shared events, faculty and
 * year. Hidden fields, and any detail of a private account, add nothing.
 */
export async function getSuggestions(me: string, limit = 8): Promise<(AuthorDTO & { mutuals: number; faculty: string | null })[]> {
  const kept = limit <= SUGGESTIONS_KEPT ? suggested.get(me) : undefined;
  if (kept && kept.until > Date.now()) {
    const list = await showSuggestions(me, kept.people, limit);
    if (list.length === limit) return list;
  }
  const people = await rankSuggestions(me, Math.max(limit, SUGGESTIONS_KEPT));
  if (suggested.size >= 5000) suggested.clear();
  suggested.set(me, { people, until: Date.now() + SUGGESTIONS_MS });
  return showSuggestions(me, people, limit);
}

/** The order may be a few minutes old. Who may be suggested, and what is shown of them, never is. */
async function showSuggestions(me: string, people: { user_id: string; mutuals: number }[], limit: number) {
  if (!people.length) return [];
  const { rows } = await db.execute<{ user_id: string; faculty: string | null }>(sql`
    select p.user_id, case when p.hide_faculty or p.is_private then null else p.faculty end as faculty
    from profiles p where p.user_id = any(${sql.param(people.map((x) => x.user_id))}::uuid[]) and ${mayBeSuggested(me)}`);
  const allowed = new Map(rows.map((r) => [r.user_id, r.faculty]));
  const list = people.filter((x) => allowed.has(x.user_id)).slice(0, limit);
  const authors = await getAuthors(list.map((x) => x.user_id));
  return list.map((x) => ({ ...authors.get(x.user_id)!, mutuals: x.mutuals, faculty: allowed.get(x.user_id) ?? null }));
}

/** Ranking looks at everyone on campus, so each person's order is kept for a few minutes. */
const SUGGESTIONS_MS = 5 * 60_000;
const SUGGESTIONS_KEPT = 40;
const suggested = new Map<string, { people: { user_id: string; mutuals: number }[]; until: number }>();

/** SQL, for a profile aliased p: active, not already connected or asked, and no block either way. */
const mayBeSuggested = (me: string) => sql`p.user_id <> ${me}::uuid
        and p.status = 'approved' and p.deletion_requested_at is null
        and not exists (select 1 from connections c where c.user_low = least(p.user_id, ${me}::uuid) and c.user_high = greatest(p.user_id, ${me}::uuid) and (c.status <> 'declined' or c.requester_id = ${me}::uuid))
        and not exists (select 1 from blocks b where b.blocker_id = ${me}::uuid and b.blocked_id = p.user_id)
        and not exists (select 1 from blocks b where b.blocker_id = p.user_id and b.blocked_id = ${me}::uuid)`;

async function rankSuggestions(me: string, limit: number) {
  const { rows } = await db.execute<{ user_id: string; mutuals: number }>(sql`
    with mine as materialized (
      select f.uid, 1 / ln((select count(*) from connections x where x.status = 'accepted' and (x.user_low = f.uid or x.user_high = f.uid)) + 1.0) as weight
      from (select case when user_low = ${me}::uuid then user_high else user_low end as uid
            from connections where status = 'accepted' and (user_low = ${me}::uuid or user_high = ${me}::uuid)) f
    ),
    mutual as (
      select e.uid, count(*)::int as n, sum(e.weight) as score from (
        select c.user_high as uid, m.weight from mine m join connections c on c.user_low = m.uid and c.status = 'accepted'
        union all
        select c.user_low, m.weight from mine m join connections c on c.user_high = m.uid and c.status = 'accepted'
      ) e group by e.uid
    ),
    shared_groups as (
      select b.user_id as uid, count(*) as n from presentation_group_members a join presentation_group_members b on b.group_id = a.group_id
      where a.user_id = ${me}::uuid and a.status = 'active' and b.status = 'active' group by b.user_id
    ),
    shared_events as (
      select b.user_id as uid, count(*) as n from event_rsvps a join event_rsvps b on b.event_id = a.event_id
      where a.user_id = ${me}::uuid and a.status = 'going' and b.status = 'going' group by b.user_id
    ),
    viewer as (select faculty, graduation_year from profiles where user_id = ${me}::uuid),
    people as (
      select p.*, coalesce(mu.n, 0) as mutuals, coalesce(mu.score, 0) as mutual_score,
        coalesce(sg.n, 0) as shared_groups, coalesce(se.n, 0) as shared_events
      from profiles p
      left join mutual mu on mu.uid = p.user_id
      left join shared_groups sg on sg.uid = p.user_id
      left join shared_events se on se.uid = p.user_id
      where ${mayBeSuggested(me)}
    )
    select p.user_id, p.mutuals
    from people p, viewer
    order by p.mutual_score + 0.8 * least(p.shared_groups, 2) + 0.5 * least(p.shared_events, 2)
        + case when p.is_private then 0 else 0.5 * ${relevanceOf(sql`p`, sql`viewer`)} end desc,
      p.approved_at desc nulls last, p.user_id
    limit ${limit}
  `);
  return rows;
}

/** Everyone `me` interacted with, 0 to 1. Used to order stories. */
export async function getCloseness(me: string): Promise<Map<string, number>> {
  const { rows } = await db.execute<{ who: string; c: number }>(sql`with ${pointsCte(me)} select who, ${closenessOf(sql`pts`)}::float8 as c from points`);
  return new Map(rows.map((r) => [r.who, Number(r.c)]));
}
