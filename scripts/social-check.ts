/**
 * Checks editing, polls, search and group chats through the real server
 * actions, with invented students. Never runs on the live database.
 *   node --env-file=<copy.env> --import tsx scripts/social-check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { parse } from "dotenv";

const host = (u?: string) => new URL(u ?? "postgres://none").host.replace("-pooler", "");
const req = createRequire(__filename);
const stub = (path: string, exports: unknown) => {
  req.cache[path] = Object.assign(new (req("node:module"))(path), { loaded: true, exports });
};
let who = { id: "", email: "", name: "", emailVerified: true };
stub(req.resolve("server-only"), {});
stub(req.resolve("next/cache"), { revalidatePath() {}, revalidateTag() {}, refresh() {} });
stub(req.resolve("../src/lib/auth/server.ts"), { auth: { getSession: async () => ({ data: { user: who, session: {} } }) } });

async function main() {
  const live = parse(readFileSync(".env.local"));
  if (!process.env.DATABASE_URL || host(process.env.DATABASE_URL) === host(live.DATABASE_URL)) throw new Error("Point DATABASE_URL at a copy of the database, not the live one.");
  if (process.env.S3_ENDPOINT === live.S3_ENDPOINT) throw new Error("Point S3_ENDPOINT away from the live file storage.");
  const { db, schema } = await import("../src/db");
  const { sql, eq } = await import("drizzle-orm");
  const Feed = await import("../src/server/feed");
  const Events = await import("../src/server/events");
  const Msg = await import("../src/server/messages");
  const A = await import("../src/actions/feed");
  const G = await import("../src/actions/groups");
  const M = await import("../src/actions/messages");
  const { deleteAccount } = await import("../src/server/deletion");

  let n = 0;
  const ok = (c: unknown, m: string) => {
    assert.ok(c, m);
    n++;
    console.log("ok ", m);
  };
  const [campus] = await db.select().from(schema.campuses).limit(1);
  const users: string[] = [];
  const person = async (name: string, isPrivate = false) => {
    const id = randomUUID();
    const tag = id.slice(0, 8);
    await db.execute(sql`insert into neon_auth."user" (id, name, email, "emailVerified") values (${id}, ${name}, ${`scheck-${tag}@example.com`}, true)`);
    await db.insert(schema.profiles).values({ userId: id, campusId: campus.id, displayName: name, handle: `sc_${tag}`, status: "approved", approvedAt: new Date(), isPrivate });
    users.push(id);
    return id;
  };
  const as = (id: string) => void (who = { id, email: "x@example.com", name: "x", emailVerified: true });
  const connect = async (a: string, b: string) => {
    const [userLow, userHigh] = [a, b].sort();
    await db.insert(schema.connections).values({ userLow, userHigh, requesterId: a, status: "accepted" });
  };
  const err = (r: { ok: boolean; error?: string }) => (r.ok ? "" : r.error);

  try {
    const [ana, ben, cem, hid] = [await person("Ana"), await person("Ben"), await person("Cem"), await person("Hidden", true)];
    const word = `zq${randomUUID().slice(0, 8)}`;

    // ---- editing
    as(ana);
    const p1 = randomUUID();
    ok((await A.createPostAction({ id: p1, body: `first ${word}`, images: [] })).ok, "a plain post is created");
    const e1 = await A.editPostAction({ id: p1, body: `second ${word}`, alts: [] });
    ok(e1.ok && e1.data?.body === `second ${word}` && e1.data.editedAt, "the author can edit it, and it is marked edited");
    ok((await db.select().from(schema.postEdits).where(eq(schema.postEdits.postId, p1)))[0]?.body === `first ${word}`, "the earlier text is kept");
    ok(err(await A.editPostAction({ id: p1, body: "  ", alts: [] })) === "post_empty", "it cannot be edited to nothing");
    const e2 = await A.editPostAction({ id: p1, body: `second ${word}`, alts: [] });
    ok(e2.ok && (await db.select().from(schema.postEdits).where(eq(schema.postEdits.postId, p1))).length === 1, "saving with no change records nothing");
    as(ben);
    ok(err(await A.editPostAction({ id: p1, body: "hacked", alts: [] })) === "not_found", "someone else cannot edit it");
    const [ph] = await db.insert(schema.posts).values({ campusId: campus.id, authorId: ana, body: "" }).returning();
    const [m1] = await db.insert(schema.postMedia).values({ postId: ph.id, storageKey: "check/none", width: 10, height: 10, position: 0 }).returning();
    as(ana);
    const e3 = await A.editPostAction({ id: ph.id, body: "", alts: [{ id: m1.id, alt: "A red door" }] });
    ok(e3.ok && e3.data?.media[0].alt === "A red door" && !e3.data.editedAt, "a photo description can be added later, without an edited mark");
    await A.editPostAction({ id: p1, body: `second ${word}`, alts: [{ id: m1.id, alt: "wrong post" }] });
    ok((await Feed.getPost(ana, ph.id))?.media[0].alt === "A red door", "a description cannot be changed through another post");
    await db.update(schema.posts).set({ hiddenAt: new Date() }).where(eq(schema.posts.id, ph.id));
    ok(err(await A.editPostAction({ id: ph.id, body: "back", alts: [] })) === "not_found", "a post hidden by an admin cannot be edited");

    // ---- polls
    const q = randomUUID();
    const poll = { options: ["Library", "Cafe", "Home"], days: 1 as const };
    ok(err(await A.createPostAction({ id: randomUUID(), body: "", images: [], poll })) === "poll_question", "a poll needs a question");
    ok(err(await A.createPostAction({ id: randomUUID(), body: "x", images: [], poll: { ...poll, options: ["a", "A"] } })) === "poll_same_options", "choices must differ");
    ok(err(await A.createPostAction({ id: randomUUID(), body: "x", images: [], poll: { ...poll, options: ["a"] } })) === "poll_two_options", "one choice is not a poll");
    ok((await A.createPostAction({ id: q, body: `where ${word}`, images: [], poll })).ok, "a poll is created");
    const opt = (await Feed.getPost(ana, q))!.poll!.options;
    ok(opt.map((o) => o.label).join() === "Library,Cafe,Home" && opt.every((o) => o.votes === 0), "choices keep their order, and the author sees counts");
    ok((await Feed.getPost(ben, q))!.poll!.options.every((o) => o.votes === null), "others get no counts before voting");
    as(ben);
    const v1 = await A.voteAction({ postId: q, optionId: opt[0].id });
    ok(v1.ok && v1.data?.options[0].votes === 1 && v1.data.myOption === opt[0].id, "voting returns the counts");
    const v2 = await A.voteAction({ postId: q, optionId: opt[1].id });
    ok(v2.ok && v2.data?.total === 1 && v2.data.options[1].votes === 1, "changing a vote moves it, never adds one");
    await Promise.all([0, 1, 2, 0, 1].map((i) => A.voteAction({ postId: q, optionId: opt[i].id })));
    ok((await Feed.getPost(ana, q))!.poll!.total === 1, "five votes at once from one person still count once");
    as(ana);
    ok(err(await A.editPostAction({ id: q, body: "changed question", alts: [] })) === "poll_locked", "the question is fixed once someone voted");
    const q2 = randomUUID();
    await A.createPostAction({ id: q2, body: "other poll", images: [], poll });
    const other = (await Feed.getPost(ana, q2))!.poll!.options[0].id;
    ok(!(await A.voteAction({ postId: q, optionId: other })).ok, "a choice from another poll is refused");
    await db.execute(sql`update polls set ends_at = now() - interval '1 second' where post_id = ${q}`);
    as(cem);
    ok(err(await A.voteAction({ postId: q, optionId: opt[0].id })) === "poll_closed", "no votes after the end");
    ok((await Feed.getPost(cem, q))!.poll!.options.some((o) => o.votes === 1), "after the end everyone sees the result");
    as(hid);
    const hq = randomUUID();
    await A.createPostAction({ id: hq, body: `secret ${word}`, images: [], poll });
    const hopt = (await Feed.getPost(hid, hq))!.poll!.options[0].id;
    as(cem);
    ok(err(await A.voteAction({ postId: hq, optionId: hopt })) === "not_found", "a private account's poll is closed to strangers");

    // ---- search
    const found = async (me: string, s: string) => (await Feed.searchPosts(me, campus.id, s)).map((p) => p.id);
    ok((await found(cem, word)).join() === [q, p1].join(), "search finds posts, newest first, without the private one");
    ok((await found(hid, word)).includes(hq), "your own private posts are found by you");
    ok((await found(cem, `${word} second`)).join() === p1, "every word must match, in any order");
    ok((await found(cem, `${word} first`)).length === 0, "text from before an edit is not found");
    ok((await found(cem, "%")).length === 0 && (await found(cem, "%%__")).length === 0, "wildcards are plain text");
    const ar = randomUUID();
    as(ana);
    await A.createPostAction({ id: ar, body: `أحتاج إلى مُذكّرة الإحصاء ${word}`, images: [] });
    ok((await found(cem, `الاحصاء مذكره ${word}`)).join() === ar, "Arabic spelling variants match");
    await A.deletePostAction(ar);
    ok((await found(cem, `الاحصاء ${word}`)).length === 0, "deleted posts are not found");
    const ev = async (title: string, days: number, creatorId = ana) =>
      (await db.insert(schema.events).values({ campusId: campus.id, creatorId, title: `${title} ${word}`, description: "d", place: "Hall", startsAt: new Date(Date.now() + days * 864e5), category: "social" }).returning())[0].id;
    const [past, far, soon] = [await ev("past", -5), await ev("far", 9), await ev("soon", 2)];
    ok((await Events.searchEvents(cem, campus.id, `hall ${word}`)).map((e) => e.id).join() === [soon, far, past].join(), "events: next first, past ones last");
    await db.insert(schema.blocks).values({ blockerId: ana, blockedId: cem });
    ok((await Events.searchEvents(cem, campus.id, word)).length === 0 && (await found(cem, word)).length === 0, "nothing from someone who blocked you");
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, ana));

    // ---- group chat
    await connect(ana, ben);
    await connect(ana, cem);
    as(ana);
    const g = await G.createGroupAction({ title: "Plan", subject: "MKT" });
    assert.ok(g.ok, err(g));
    const gid = (await db.select().from(schema.presentationGroups).where(eq(schema.presentationGroups.ownerId, ana)))[0].id;
    const [conv] = await db.select().from(schema.conversations).where(eq(schema.conversations.groupId, gid));
    const inChat = async () => (await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.conversationId, conv.id))).map((m) => m.userId).sort().join();
    const list = (...ids: string[]) => ids.sort().join();
    ok((await inChat()) === list(ana), "a new group has a chat with its owner in it");
    await G.inviteToGroupAction({ groupId: gid, userIds: [ben, cem] });
    ok((await inChat()) === list(ana), "an invited person is not in the chat yet");
    const send = (body: string) => M.sendMessageAction({ id: randomUUID(), conversationId: conv.id, body });
    as(ben);
    ok(!(await send("too early")).ok, "and cannot write in it");
    await G.respondGroupAction({ groupId: gid, accept: true });
    as(cem);
    await G.respondGroupAction({ groupId: gid, accept: true });
    ok((await inChat()) === list(ana, ben, cem), "accepting adds them");
    ok((await send("hello from cem")).ok, "members can write, connected to each other or not");
    const mine = async () => (await Msg.getMessages(cem, conv.id)).messages.at(-1)!;
    ok((await mine()).tick === "sent" && (await mine()).senderName === "Cem", "a new message shows sent, with a name");
    await Msg.markSeen(ana, conv.id);
    ok((await mine()).tick !== "seen" && (await mine()).seenBy.length === 1, "seen by one of two is not seen yet");
    const rows = (await Msg.listConversations(ben)).filter((c) => c.id === conv.id);
    ok(rows.length === 1 && rows[0].group?.title === "Plan" && rows[0].unread === 1, "the group shows once in the message list, with its unread count");
    as(ben);
    await G.leaveGroupAction(gid);
    ok((await inChat()) === list(ana, cem), "leaving removes you from the chat");
    ok((await mine()).tick === "seen", "someone who left no longer holds back the ticks");
    ok(!(await send("still here?")).ok && !(await Msg.conversationFor(ben, conv.id)), "and closes it to you");
    as(ana);
    ok((await G.transferGroupAction({ groupId: gid, userId: cem })).ok && (await inChat()) === list(ana, cem), "a new owner keeps everyone in");
    as(cem);
    await G.removeFromGroupAction({ groupId: gid, userId: ana });
    ok((await inChat()) === list(cem), "removing someone removes them from the chat");
    await G.archiveGroupAction(gid);
    ok(err(await send("late")) === "group_archived", "an archived group is read-only");
    ok((await Msg.getMessages(cem, conv.id)).messages.length === 1, "but can still be read");
    // ownership passes on when an owner's account is deleted
    as(cem);
    await G.createGroupAction({ title: "Two", subject: "MKT" });
    const g2 = (await db.select().from(schema.presentationGroups).where(eq(schema.presentationGroups.title, "Two"))).find((x) => x.ownerId === cem)!.id;
    await db.insert(schema.presentationGroupMembers).values({ groupId: g2, userId: ana, status: "active", respondedAt: new Date() });
    await deleteAccount(cem, { requireDue: false });
    const [c2] = await db.select().from(schema.conversations).where(eq(schema.conversations.groupId, g2));
    const left = await db.select().from(schema.conversationMembers).where(eq(schema.conversationMembers.conversationId, c2.id));
    ok(left.length === 1 && left[0].userId === ana, "when the owner's account is deleted, the chat stays with the others");
  } finally {
    await db.execute(sql`delete from presentation_groups where owner_id in ${users}`);
    for (const id of users) {
      await db.execute(sql`delete from rate_limits where bucket like ${`%:${id}`}`);
      await db.execute(sql`delete from neon_auth."user" where id = ${id}`);
    }
  }
  console.log(`\n${n} checks passed`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
