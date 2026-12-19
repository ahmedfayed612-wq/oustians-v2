import "server-only";
import { and, asc, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { canSeeAuthor } from "./graph";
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

export type PostDTO = {
  id: string;
  body: string;
  createdAt: string;
  author: AuthorDTO;
  media: { url: string; width: number; height: number; blur: string | null }[];
  reactionCount: number;
  commentCount: number;
  myReaction: ReactionKind | null;
  reactionBreakdown: Partial<Record<ReactionKind, number>>;
  mine: boolean;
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
export async function getFeed(me: string, campusId: string, cursor: string | null, authorId?: string) {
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

export async function getPost(me: string, postId: string) {
  const rows = await db
    .select()
    .from(schema.posts)
    .where(
      and(eq(schema.posts.id, postId), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt), canSeeAuthor(me, schema.posts.authorId)),
    );
  return (await hydratePosts(me, rows))[0] ?? null;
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
        verified: p.accountType !== "student" || p.isVerifiedOrganizer,
        organizer: p.isVerifiedOrganizer,
        accountType: p.accountType,
      },
    ]),
  );
}

async function hydratePosts(me: string, posts: (typeof schema.posts.$inferSelect)[]): Promise<PostDTO[]> {
  if (!posts.length) return [];
  const ids = posts.map((p) => p.id);
  const [authors, media, mine, breakdown] = await Promise.all([
    getAuthors(posts.map((p) => p.authorId)),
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
  ]);
  const sign = await signMany(media.map((m) => m.storageKey));
  return posts.map((p) => ({
    id: p.id,
    body: p.body,
    createdAt: p.createdAt.toISOString(),
    author: authors.get(p.authorId)!,
    media: media
      .filter((m) => m.postId === p.id)
      .map((m) => ({ url: sign(m.storageKey)!, width: m.width, height: m.height, blur: m.blurDataUrl })),
    reactionCount: p.reactionCount,
    commentCount: p.commentCount,
    myReaction: mine.find((r) => r.targetId === p.id)?.kind ?? null,
    reactionBreakdown: Object.fromEntries(breakdown.filter((b) => b.targetId === p.id).map((b) => [b.kind, b.n])),
    mine: p.authorId === me,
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

/** People-you-may-know: same faculty/year and mutual connections, excluding blocks and existing relations. */
export async function getSuggestions(me: string, limit = 8): Promise<(AuthorDTO & { mutuals: number; faculty: string | null })[]> {
  const rows = await db.execute<{ user_id: string; mutuals: number; faculty: string | null }>(sql`
    with mine as (
      select case when user_low = ${me} then user_high else user_low end as uid
      from connections where status = 'accepted' and (user_low = ${me} or user_high = ${me})
    ), me_p as (select faculty, graduation_year from profiles where user_id = ${me})
    select p.user_id, case when p.hide_faculty or p.is_private then null else p.faculty end as faculty,
      (select count(*)::int from connections c join mine m on m.uid = case when c.user_low = p.user_id then c.user_high else c.user_low end
        where c.status = 'accepted' and (c.user_low = p.user_id or c.user_high = p.user_id)) as mutuals
    from profiles p, me_p
    where p.user_id <> ${me}
      and p.status = 'approved' and p.deletion_requested_at is null
      and not exists (select 1 from connections c where (c.user_low = least(p.user_id, ${me}::uuid) and c.user_high = greatest(p.user_id, ${me}::uuid)) and (c.status <> 'declined' or c.requester_id = ${me}))
      and not exists (select 1 from blocks b where (b.blocker_id = ${me} and b.blocked_id = p.user_id) or (b.blocker_id = p.user_id and b.blocked_id = ${me}))
    order by mutuals desc,
      (p.faculty is not distinct from me_p.faculty) desc,
      (p.graduation_year is not distinct from me_p.graduation_year) desc,
      p.approved_at desc nulls last
    limit ${limit}
  `);
  const authors = await getAuthors(rows.rows.map((r) => r.user_id));
  return rows.rows.map((r) => ({ ...authors.get(r.user_id)!, mutuals: r.mutuals, faculty: r.faculty }));
}
