"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { adminOrThrow, memberOrThrow } from "@/server/viewer";
import { fail, run } from "@/server/action";
import { limit } from "@/server/limit";
import { canSeeAuthor } from "@/server/graph";
import { deleteObjects, ownsKey } from "@/server/storage";
import { audit } from "@/server/audit";
import { getComments, getFeed, getForYou, getPost, isForYouCursor } from "@/server/feed";
import { notify } from "@/server/notify";

const uuid = z.string().uuid();
const image = z.object({
  key: z.string().max(200),
  width: z.number().int().positive().max(10000),
  height: z.number().int().positive().max(10000),
  blurDataUrl: z.string().max(4000).nullable().optional(),
  alt: z.string().trim().max(500, "alt_long").optional(),
});
const poll = z.object({
  options: z
    .array(z.string().trim().min(1, "poll_option_empty").max(80, "poll_option_long"))
    .min(2, "poll_two_options")
    .max(4)
    .refine((o) => new Set(o.map((x) => x.toLowerCase())).size === o.length, "poll_same_options"),
  days: z.union([z.literal(1), z.literal(3), z.literal(7)]),
});

export async function loadFeedAction(cursor: string | null, authorId?: string) {
  return run(z.object({ cursor: z.string().max(200).nullable(), authorId: uuid.optional() }), { cursor, authorId }, async (d) => {
    const v = await memberOrThrow();
    if (isForYouCursor(d.cursor)) return getForYou(v.user.id, v.campus.id, d.cursor);
    return getFeed(v.user.id, v.campus.id, d.cursor, d.authorId);
  });
}

/** For the "new posts" button. Almost always nothing, which costs one small query. */
export async function newPostsAction(newerThan: string) {
  return run(z.string().datetime(), newerThan, async (since) => {
    const v = await memberOrThrow();
    return (await getFeed(v.user.id, v.campus.id, null, undefined, since)).posts;
  });
}

/** Text up to 5,000 characters, up to four images already uploaded via /api/uploads, and a poll if the text asks a question. */
export async function createPostAction(input: { id: string; body: string; images: z.infer<typeof image>[]; poll?: z.infer<typeof poll> | null }) {
  return run(
    z.object({ id: uuid, body: z.string().max(5000, "invalid").default(""), images: z.array(image).max(4, "too_many_images"), poll: poll.nullish() }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "post");
      const body = d.body.trim();
      if (!body && d.poll) fail("poll_question");
      if (!body && !d.images.length) fail("post_empty");
      if (d.images.some((i) => !ownsKey(i.key, "post", v.user.id))) fail("forbidden");
      // Idempotent: a retried submit with the same client id returns the same post.
      const [existing] = await db.select({ id: schema.posts.id }).from(schema.posts).where(eq(schema.posts.id, d.id));
      if (!existing) {
        await db.transaction(async (tx) => {
          await tx.insert(schema.posts).values({ id: d.id, campusId: v.campus.id, authorId: v.user.id, body });
          if (d.images.length)
            await tx.insert(schema.postMedia).values(
              d.images.map((img, i) => ({
                postId: d.id,
                storageKey: img.key,
                width: img.width,
                height: img.height,
                blurDataUrl: img.blurDataUrl ?? null,
                position: i,
                alt: img.alt || null,
              })),
            );
          if (d.poll) {
            await tx.insert(schema.polls).values({ postId: d.id, endsAt: sql`now() + make_interval(days => ${d.poll.days})` });
            await tx.insert(schema.pollOptions).values(d.poll.options.map((label, position) => ({ postId: d.id, position, label })));
          }
        });
      }
      revalidatePath("/");
      return getPost(v.user.id, d.id);
    },
  );
}

/**
 * Authors can change the text and photo descriptions at any time. A poll's
 * question is fixed after the first vote, so nobody's vote changes meaning.
 */
export async function editPostAction(input: { id: string; body: string; alts: { id: string; alt: string }[] }) {
  return run(
    z.object({ id: uuid, body: z.string().max(5000, "invalid"), alts: z.array(z.object({ id: uuid, alt: z.string().trim().max(500, "alt_long") })).max(4) }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "edit");
      const body = d.body.trim();
      await db.transaction(async (tx) => {
        const P = schema.posts;
        const [post] = await tx
          .select({ body: P.body })
          .from(P)
          .where(and(eq(P.id, d.id), eq(P.authorId, v.user.id), isNull(P.deletedAt), isNull(P.hiddenAt)))
          .for("update");
        if (!post) fail("not_found");
        if (body !== post.body) {
          const { rows } = await tx.execute<{ poll: boolean; votes: boolean; media: boolean }>(sql`select
            exists (select 1 from polls where post_id = ${d.id}) as poll,
            exists (select 1 from poll_votes where post_id = ${d.id}) as votes,
            exists (select 1 from post_media where post_id = ${d.id}) as media`);
          if (rows[0].votes) fail("poll_locked");
          if (!body && rows[0].poll) fail("poll_question");
          if (!body && !rows[0].media) fail("post_empty");
          await tx.insert(schema.postEdits).values({ postId: d.id, body: post.body });
          await tx.update(P).set({ body, editedAt: new Date() }).where(eq(P.id, d.id));
        }
        for (const a of d.alts)
          await tx
            .update(schema.postMedia)
            .set({ alt: a.alt || null })
            .where(and(eq(schema.postMedia.id, a.id), eq(schema.postMedia.postId, d.id)));
      });
      revalidatePath("/");
      return getPost(v.user.id, d.id);
    },
  );
}

/** One vote each. It can be changed until voting ends. */
export async function voteAction(input: { postId: string; optionId: string }) {
  return run(z.object({ postId: uuid, optionId: uuid }), input, async (d) => {
    const v = await memberOrThrow();
    await limit(v.user.id, "vote");
    if (!(await getPost(v.user.id, d.postId))) fail("not_found");
    const { rows } = await db.execute(sql`
      insert into poll_votes (post_id, user_id, option_id)
      select o.post_id, ${v.user.id}, o.id
      from poll_options o join polls p on p.post_id = o.post_id join posts t on t.id = o.post_id
      where o.id = ${d.optionId} and o.post_id = ${d.postId} and p.ends_at > now()
      for key share of t
      on conflict (post_id, user_id) do update set option_id = excluded.option_id, created_at = now()
      returning post_id`);
    if (!rows.length) fail("poll_closed");
    return (await getPost(v.user.id, d.postId))?.poll ?? null;
  });
}

export async function deletePostAction(postId: string) {
  return run(uuid, postId, async (id) => {
    const v = await memberOrThrow();
    const res = await db
      .update(schema.posts)
      .set({ deletedAt: new Date() })
      .where(and(eq(schema.posts.id, id), eq(schema.posts.authorId, v.user.id), isNull(schema.posts.deletedAt)))
      .returning({ id: schema.posts.id });
    if (!res.length) fail("not_found");
    return null;
  });
}

/** Undo for the 5-second window (D-10). */
export async function restorePostAction(postId: string) {
  return run(uuid, postId, async (id) => {
    const v = await memberOrThrow();
    await db
      .update(schema.posts)
      .set({ deletedAt: null })
      .where(and(eq(schema.posts.id, id), eq(schema.posts.authorId, v.user.id), sql`${schema.posts.deletedAt} > now() - interval '1 minute'`));
    return null;
  });
}

/** Admins only: keep one post above everyone's ranked feed for three days, or take it down. */
export async function pinPostAction(input: { postId: string; pinned: boolean }) {
  return run(z.object({ postId: uuid, pinned: z.boolean() }), input, async (d) => {
    const v = await adminOrThrow();
    await db.transaction(async (tx) => {
      const [post] = await tx
        .select({ id: schema.posts.id })
        .from(schema.posts)
        .where(and(eq(schema.posts.id, d.postId), eq(schema.posts.campusId, v.campus.id), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt)));
      if (!post) fail("not_found");
      // One pinned post per campus.
      await tx
        .update(schema.posts)
        .set({ pinnedUntil: null })
        .where(and(eq(schema.posts.campusId, v.campus.id), d.pinned ? sql`${schema.posts.pinnedUntil} is not null` : eq(schema.posts.id, d.postId)));
      if (d.pinned) await tx.update(schema.posts).set({ pinnedUntil: sql`now() + interval '3 days'` }).where(eq(schema.posts.id, d.postId));
      await audit({ actorId: v.user.id, action: d.pinned ? "post.pinned" : "post.unpinned", targetType: "post", targetId: d.postId }, tx);
    });
    revalidatePath("/");
    return null;
  });
}

/**
 * Four reactions; one per person per target. Choosing another kind replaces
 * it; choosing the active one again (kind = null) removes it.
 */
export async function reactAction(input: { targetType: "post" | "comment"; targetId: string; kind: (typeof schema.reactionKind.enumValues)[number] | null }) {
  return run(
    z.object({ targetType: z.enum(["post", "comment"]), targetId: uuid, kind: z.enum(schema.reactionKind.enumValues).nullable() }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "reaction");
      const me = v.user.id;
      // Access check against the post the target belongs to.
      const [target] =
        d.targetType === "post"
          ? await db
              .select({ postId: schema.posts.id, owner: schema.posts.authorId })
              .from(schema.posts)
              .where(and(eq(schema.posts.id, d.targetId), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt), canSeeAuthor(me, schema.posts.authorId)))
          : await db
              .select({ postId: schema.comments.postId, owner: schema.comments.authorId })
              .from(schema.comments)
              .innerJoin(schema.posts, eq(schema.posts.id, schema.comments.postId))
              .where(and(eq(schema.comments.id, d.targetId), isNull(schema.comments.deletedAt), canSeeAuthor(me, schema.posts.authorId)));
      if (!target) fail("not_found");
      const key = and(eq(schema.reactions.userId, me), eq(schema.reactions.targetType, d.targetType), eq(schema.reactions.targetId, d.targetId));
      if (d.kind === null) {
        await db.delete(schema.reactions).where(key);
      } else {
        const [prev] = await db.select({ kind: schema.reactions.kind }).from(schema.reactions).where(key);
        await db
          .insert(schema.reactions)
          .values({ userId: me, targetType: d.targetType, targetId: d.targetId, kind: d.kind })
          .onConflictDoUpdate({
            target: [schema.reactions.userId, schema.reactions.targetType, schema.reactions.targetId],
            set: { kind: d.kind },
          });
        if (!prev && d.targetType === "post")
          await notify({ userId: target.owner, actorId: me, kind: "post_reaction", entityId: target.postId, data: { reaction: d.kind } });
      }
      return null;
    },
  );
}

export async function loadCommentsAction(postId: string) {
  return run(uuid, postId, async (id) => {
    const v = await memberOrThrow();
    const post = await getPost(v.user.id, id);
    if (!post) fail("not_found");
    return getComments(v.user.id, id);
  });
}

export async function addCommentAction(input: { postId: string; parentId?: string | null; body: string }) {
  return run(
    z.object({ postId: uuid, parentId: uuid.nullish(), body: z.string().trim().min(1, "post_empty").max(2000) }),
    input,
    async (d) => {
      const v = await memberOrThrow();
      await limit(v.user.id, "comment");
      const me = v.user.id;
      const [post] = await db
        .select({ id: schema.posts.id, owner: schema.posts.authorId })
        .from(schema.posts)
        .where(and(eq(schema.posts.id, d.postId), isNull(schema.posts.deletedAt), isNull(schema.posts.hiddenAt), canSeeAuthor(me, schema.posts.authorId)));
      if (!post) fail("not_found");
      let parentAuthor: string | null = null;
      let parentId = d.parentId ?? null;
      if (parentId) {
        const [parent] = await db
          .select({ author: schema.comments.authorId, parentId: schema.comments.parentId })
          .from(schema.comments)
          .where(and(eq(schema.comments.id, parentId), eq(schema.comments.postId, d.postId)));
        if (!parent) fail("not_found");
        // Replying to a reply attaches to the top-level comment (one level only).
        if (parent.parentId) parentId = parent.parentId;
        parentAuthor = parent.author;
      }
      const [c] = await db
        .insert(schema.comments)
        .values({ postId: d.postId, authorId: me, parentId, body: d.body })
        .returning({ id: schema.comments.id });
      await notify({ userId: post.owner, actorId: me, kind: "comment", entityId: d.postId });
      if (parentAuthor && parentAuthor !== post.owner)
        await notify({ userId: parentAuthor, actorId: me, kind: "comment_reply", entityId: d.postId });
      return { id: c.id, comments: await getComments(me, d.postId) };
    },
  );
}

export async function deleteCommentAction(commentId: string) {
  return run(uuid, commentId, async (id) => {
    const v = await memberOrThrow();
    const res = await db
      .update(schema.comments)
      .set({ deletedAt: new Date() })
      .where(and(eq(schema.comments.id, id), eq(schema.comments.authorId, v.user.id), isNull(schema.comments.deletedAt)))
      .returning({ postId: schema.comments.postId });
    if (!res.length) fail("not_found");
    return getComments(v.user.id, res[0].postId);
  });
}

/** Called if the composer gives up on a post: remove its uploaded images. */
export async function discardUploadsAction(keys: string[]) {
  return run(z.array(z.string().max(200)).max(4), keys, async (list) => {
    const v = await memberOrThrow();
    const mine = list.filter((k) => ownsKey(k, "post", v.user.id) || ownsKey(k, "story", v.user.id) || ownsKey(k, "event", v.user.id));
    // Only delete keys that are not referenced by a post.
    const used = mine.length
      ? await db.select({ k: schema.postMedia.storageKey }).from(schema.postMedia).where(inArray(schema.postMedia.storageKey, mine))
      : [];
    await deleteObjects(mine.filter((k) => !used.some((u) => u.k === k)));
    return null;
  });
}
