/**
 * Checks the ranking code against a real Postgres database with invented
 * students. Never runs on the database in .env.local (that one is live).
 *   node --env-file=<copy.env> --import tsx scripts/feed-check.ts [--keep]
 * --keep leaves the invented students in place, to look at the feed in the app.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { parse } from "dotenv";

const host = (u?: string) => new URL(u ?? "postgres://none").host.replace("-pooler", "");
const HOUR = 3600e3;

// Server modules import "server-only", which throws outside Next.js. This script is server-side.
const req = createRequire(__filename);
req.cache[req.resolve("server-only")] = Object.assign(new (req("node:module"))("server-only"), { loaded: true, exports: {} });

async function main() {
  const live = parse(readFileSync(".env.local"));
  if (!process.env.DATABASE_URL || host(process.env.DATABASE_URL) === host(live.DATABASE_URL)) throw new Error("Point DATABASE_URL at a copy of the database, not the live one.");
  const { db, schema } = await import("../src/db");
  const { sql, eq, inArray } = await import("drizzle-orm");
  const R = await import("../src/server/ranking");
  const F = await import("../src/server/feed");
  const P = await import("../src/server/people");
  const E = await import("../src/server/events");
  const S = await import("../src/server/stories");

  let n = 0;
  const ok = (c: unknown, m: string) => {
    assert.ok(c, m);
    n++;
    console.log("ok ", m);
  };
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  const at = new Date();
  const ago = (h: number) => new Date(at.getTime() - h * HOUR);
  const [campus] = await db.select().from(schema.campuses).limit(1);
  const users: string[] = [];
  const events: string[] = [];

  type Extra = Partial<typeof schema.profiles.$inferInsert>;
  const person = async (name: string, faculty: string | null, graduationYear: number | null, x: Extra = {}) => {
    const id = randomUUID();
    const tag = id.slice(0, 8);
    await db.execute(sql`insert into neon_auth."user" (id, name, email, "emailVerified") values (${id}, ${name}, ${`feedcheck-${tag}@example.com`}, true)`);
    await db.insert(schema.profiles).values({ userId: id, campusId: campus.id, displayName: name, handle: `fc_${tag}`, faculty, graduationYear, status: "approved", approvedAt: at, ...x });
    users.push(id);
    return id;
  };
  const post = async (authorId: string, h: number, body = "feed check") => {
    const [p] = await db.insert(schema.posts).values({ campusId: campus.id, authorId, body, createdAt: ago(h) }).returning({ id: schema.posts.id });
    return p.id;
  };
  const order = (a: string, b: string) => (a < b ? { userLow: a, userHigh: b } : { userLow: b, userHigh: a });
  const connect = (a: string, b: string) => db.insert(schema.connections).values({ ...order(a, b), requesterId: a, status: "accepted", respondedAt: at });
  const chat = async (from: string, to: string, days: number, perDay: number) => {
    const [c] = await db.insert(schema.conversations).values(order(from, to)).onConflictDoUpdate({ target: [schema.conversations.userLow, schema.conversations.userHigh], set: { lastMessageAt: at } }).returning({ id: schema.conversations.id });
    for (let d = 0; d < days; d++)
      await db.insert(schema.messages).values(Array.from({ length: perDay }, () => ({ id: randomUUID(), conversationId: c.id, senderId: from, body: "x", createdAt: ago(d * 24) })));
  };

  try {
    const me = await person("Viewer Check", "FC-Eng", 2028);
    const friend = await person("أحمد التجربة", "FC-Eng", 2027);
    const popular = await person("Popular Stranger", "FC-Eng", 2027);
    const plain = await person("Plain Stranger", "FC-Med", 2027);
    await connect(me, friend);
    await chat(me, friend, 4, 3);
    const fPost = await post(friend, 10);
    const pPost = await post(popular, 3);
    const nPost = await post(plain, 0.2);
    // 25 viewers, 10 of them reacted to the popular post
    const crowd = [];
    for (let i = 0; i < 25; i++) crowd.push(await person(`Crowd ${i}`, null, null));
    await db.insert(schema.postViews).values(crowd.map((viewerId) => ({ postId: pPost, viewerId })));
    await db.insert(schema.reactions).values(crowd.slice(0, 10).map((userId) => ({ userId, targetType: "post" as const, targetId: pPost, kind: "fire" as const })));

    const mineOnly = async (who = me) => (await R.rankPosts(who, campus.id, { at })).filter((r) => users.includes(r.authorId));
    const score = async (id: string) => (await mineOnly()).find((r) => r.id === id)?.score;
    const pts = 5 * [0, 1, 2, 3].reduce((s, d) => s + 2 ** (-d / 30), 0);

    const r = await mineOnly();
    ok(near((await score(fPost))!, 1 + 3 * (pts / (pts + 10)) + 0.5), "a friend's score matches the formula, chat counted once a day");
    ok(near((await score(pPost))!, 1 + 0.5 + 1.5 * ((11 / 45 - 0.05) / 0.3)), "a popular post's score matches the formula");
    ok(near((await score(nPost))!, 1), "a post with no signals scores 1");
    ok(r.map((x) => x.id).join() === [fPost, pPost, nPost].join(), "order: friend, popular stranger, plain");
    const [d0, d1, d3] = [await post(plain, 23.9), await post(plain, 24), await post(plain, 73)];
    ok(near((await score(d0))!, 1) && near((await score(d1))!, 0.5) && near((await score(d3))!, -0.5), "0.5 comes off per full day, nothing in the first 24 hours");
    await post(plain, 169);
    await post(me, 5);
    ok((await mineOnly()).length === 6, "posts older than 7 days and your own are left out");

    // Privacy
    const priv = await person("Private Person", "FC-Eng", 2028, { isPrivate: true });
    const vPost = await post(priv, 1);
    ok((await score(vPost)) === undefined, "a private account you aren't connected to is left out");
    await connect(me, priv);
    ok((await score(vPost)) !== undefined, "and included once connected");
    await db.insert(schema.blocks).values({ blockerId: priv, blockedId: me });
    ok((await score(vPost)) === undefined, "a block hides it, whoever blocked");
    const muted = await person("Muted", "FC-Med", 2027);
    const mPost = await post(muted, 1);
    await db.insert(schema.mutes).values({ muterId: me, mutedId: muted });
    ok((await score(mPost)) === undefined, "muted people are left out");
    const hidden = await person("Hidden Fields", "FC-Eng", 2028, { hideFaculty: true, hideYear: true });
    const hPost = await post(hidden, 1);
    ok(near((await score(hPost))!, 1), "hidden faculty and year add nothing");
    const pushy = await person("Pushy", "FC-Med", 2027);
    await connect(me, pushy);
    await chat(pushy, me, 10, 5);
    const yPost = await post(pushy, 1);
    ok(near((await score(yPost))!, 1), "messages sent to you give the sender no closeness");
    await db.update(schema.posts).set({ hiddenAt: at }).where(eq(schema.posts.id, yPost));
    ok((await score(yPost)) === undefined, "posts hidden by a moderator are left out");

    // Views
    await R.recordViews(me, campus.id, [nPost, nPost, vPost, randomUUID()]);
    const views = await db.select().from(schema.postViews).where(eq(schema.postViews.viewerId, me));
    ok(views.length === 1 && views[0].postId === nPost, "only visible posts are recorded as seen, once");
    ok((await score(nPost)) === undefined, "a seen post leaves For you");

    // Arrange
    const make = (s: string) => s.split("").map((a, i) => ({ id: i, authorId: a, views: 99 }));
    ok(R.arrange(make("AAAABBC")).map((x) => x.authorId).join("") === "AABAABC", "no more than two posts in a row by one person");
    const many = Array.from({ length: 30 }, (_, i) => ({ id: i, authorId: `u${i}`, views: i === 28 ? 0 : i === 29 ? 4 : 50 }));
    const arr = R.arrange(many).map((x) => x.id);
    ok(arr[5] === 28 && arr[15] === 29 && new Set(arr).size === 30, "places 6 and 16 go to the least-seen posts, and nothing is lost");

    // Saved pages
    for (let i = 0; i < 25; i++) await post(crowd[i], 30 + i);
    const one = await F.getForYou(me, campus.id, null);
    const last = (await db.select().from(schema.feedSessions).where(eq(schema.feedSessions.viewerId, me))).at(-1)!;
    const goneId = last.postIds[21];
    await db.update(schema.posts).set({ deletedAt: at }).where(eq(schema.posts.id, goneId));
    await post(friend, 0.01);
    const two = await F.getForYou(me, campus.id, one.nextCursor);
    const ids = [...one.posts, ...two.posts].map((p) => p.id);
    ok(one.posts.length === 20 && new Set(ids).size === ids.length, "page two never repeats page one");
    ok(!ids.includes(goneId), "a post deleted between pages is dropped");
    ok((await F.getForYou(friend, campus.id, one.nextCursor)).posts.length === 0, "nobody else can open your saved order");
    const own = await post(me, 0.1);
    await db.update(schema.posts).set({ pinnedUntil: new Date(Date.now() + 9000 * HOUR) }).where(eq(schema.posts.id, pPost));
    const top = await F.getForYou(me, campus.id, null);
    ok(top.posts[0].id === pPost && top.posts[0].pinned && top.posts[1].id === own, "pinned post first, then your own post from the last hour");
    ok(top.posts.filter((p) => p.id === pPost).length === 1, "the pinned post appears once");

    // Suggestions
    const viaSelective = await person("Via Selective", null, null);
    const viaHub = await person("Via Hub", null, null);
    const hub = await person("Hub", null, null);
    await connect(me, hub);
    for (const c of crowd) await connect(c, hub);
    await connect(viaHub, hub);
    await connect(viaSelective, friend);
    let sug = (await F.getSuggestions(me, 500)).map((s) => s.id);
    ok(sug.indexOf(viaSelective) < sug.indexOf(viaHub), "a shared friend with few connections counts more than a hub");
    const openSame = await person("Same Open", "FC-Eng", 2028);
    const blank = await person("Blank", null, null, { approvedAt: new Date(at.getTime() + HOUR) });
    sug = (await F.getSuggestions(me, 500)).map((s) => s.id);
    ok(sug.indexOf(openSame) < sug.indexOf(blank), "same faculty and year ranks above a blank profile");
    const blankViewer = await person("Blank Viewer", null, null);
    const hiddenNew = await person("Hidden New", "FC-Eng", 2028, { hideFaculty: true, hideYear: true, approvedAt: ago(9000) });
    const forBlank = (await F.getSuggestions(blankViewer, 500)).map((s) => s.id);
    ok(forBlank.indexOf(blank) < forBlank.indexOf(openSame), "two empty faculties are not a match (newest wins)");
    sug = (await F.getSuggestions(me, 500)).map((s) => s.id);
    ok(sug.indexOf(hiddenNew) > sug.indexOf(blank), "hidden faculty and year no longer lift a suggestion");

    // Search
    const search = async (q: string) => (await P.searchPeople(me, q)).map((x) => x.id);
    ok((await search("احمد التجربه")).includes(friend), "search: احمد التجربه finds أحمد التجربة");
    const other = await person("أحمد التجربة الثاني", null, null);
    const found = await search("أَحمد التجربة");
    ok(found.indexOf(friend) < found.indexOf(other) && found.includes(other), "search: the person you know comes first");
    ok((await search("100%")).length === 0, "search: % is treated as text");
    ok((await P.listConnections(me, hub)).length > 20, "connection lists still load");

    // Stories
    for (const [a, h] of [[pushy, 1], [friend, 5], [me, 8]] as const)
      await db.insert(schema.stories).values({ authorId: a, storageKey: `none/${randomUUID()}`, width: 1, height: 1, createdAt: ago(h) });
    ok((await S.getStoryGroups(me)).map((g) => g.author.id).join() === [me, friend, pushy].join(), "stories: yours, then the friend you talk to, before a newer one");

    // Events
    const event = async (creatorId: string, days: number, x: Partial<typeof schema.events.$inferInsert> = {}) => {
      const [e] = await db.insert(schema.events).values({ campusId: campus.id, creatorId, title: "Feed check event", category: "other", place: "x", startsAt: new Date(at.getTime() + days * 24 * HOUR), ...x }).returning({ id: schema.events.id });
      events.push(e.id);
      return e.id;
    };
    const soon = await event(plain, 1);
    const withFriend = await event(plain, 3);
    await db.insert(schema.eventRsvps).values({ eventId: withFriend, userId: friend, status: "going" });
    const cancelled = await event(friend, 1, { cancelledAt: at });
    const full = await event(friend, 1, { capacity: 1 });
    await db.insert(schema.eventRsvps).values({ eventId: full, userId: hub, status: "going" });
    const ev = (await E.listEvents(me, campus.id, { scope: "foryou", limit: 500 })).map((e) => e.id);
    ok(ev.indexOf(withFriend) < ev.indexOf(soon), "events: one a friend is going to beats a sooner one");
    ok(!ev.includes(cancelled) && !ev.includes(full), "events: full and cancelled ones are left out");
    const up = (await E.listEvents(me, campus.id, { limit: 500 })).map((e) => e.id);
    ok(up.indexOf(soon) < up.indexOf(withFriend), "events: Upcoming is still soonest first");

    console.log(`\n${n} checks passed`);
  } finally {
    if (!process.argv.includes("--keep") && users.length) {
      if (events.length) await db.delete(schema.events).where(inArray(schema.events.id, events));
      await db.execute(sql`delete from neon_auth."user" where id in (${sql.join(users.map((u) => sql`${u}::uuid`), sql`, `)})`);
    }
  }
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
