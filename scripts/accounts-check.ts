/**
 * Checks account deletion and spam limits against a real database and file
 * storage with invented students. Never runs on the live ones in .env.local.
 *   node --env-file=<copy.env> --import tsx scripts/accounts-check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { parse } from "dotenv";

const host = (u?: string) => new URL(u ?? "postgres://none").host.replace("-pooler", "");
const req = createRequire(__filename);
req.cache[req.resolve("server-only")] = Object.assign(new (req("node:module"))("server-only"), { loaded: true, exports: {} });

async function main() {
  const live = parse(readFileSync(".env.local"));
  if (!process.env.DATABASE_URL || host(process.env.DATABASE_URL) === host(live.DATABASE_URL)) throw new Error("Point DATABASE_URL at a copy of the database, not the live one.");
  if (process.env.S3_ENDPOINT === live.S3_ENDPOINT) throw new Error("Point S3_ENDPOINT away from the live file storage.");
  const { db, schema } = await import("../src/db");
  const { sql, eq, inArray } = await import("drizzle-orm");
  const sharp = (await import("sharp")).default;
  const D = await import("../src/server/deletion");
  const L = await import("../src/server/limit");
  const Store = await import("../src/server/storage");

  let n = 0;
  const ok = (c: unknown, m: string) => {
    assert.ok(c, m);
    n++;
    console.log("ok ", m);
  };
  const day = 86400e3;
  const [campus] = await db.select().from(schema.campuses).limit(1);
  const users: string[] = [];
  const person = async (name: string, deletionRequestedAt: Date | null = null) => {
    const id = randomUUID();
    const tag = id.slice(0, 8);
    await db.execute(sql`insert into neon_auth."user" (id, name, email, "emailVerified") values (${id}, ${name}, ${`acheck-${tag}@example.com`}, true)`);
    await db.insert(schema.profiles).values({ userId: id, campusId: campus.id, displayName: name, handle: `ac_${tag}`, status: "approved", approvedAt: new Date(), deletionRequestedAt });
    users.push(id);
    return id;
  };
  const picture = new File([new Uint8Array(await sharp({ create: { width: 64, height: 64, channels: 3, background: "#c33" } }).png().toBuffer())], "a.png");
  const reachable = async (key: string) => (await fetch((await Store.signedUrl(key))!)).status;
  const count = async (q: ReturnType<typeof sql>) => Number((await db.execute<{ n: string }>(q)).rows[0].n);

  try {
    // ---- deletion
    const leaving = await person("Leaving", new Date(Date.now() - 15 * day));
    const waiting = await person("Waiting", new Date(Date.now() - 13 * day));
    const staying = await person("Staying");
    const due = await D.dueDeletions(1000);
    ok(due.includes(leaving), "an account 15 days after the request is due");
    ok(!due.includes(waiting) && !due.includes(staying), "13 days after, or never asked: not due");
    ok(!(await D.deleteAccount(waiting, { requireDue: true })), "deleting an account that is not due does nothing");

    const img = await Store.storeImage(picture, "post", leaving);
    const orphan = await Store.storeImage(picture, "story", leaving);
    const kept = await Store.storeImage(picture, "post", staying);
    const [low, high] = [leaving, staying].sort();
    const [p1] = await db.insert(schema.posts).values({ campusId: campus.id, authorId: leaving, body: "mine" }).returning();
    const [p2] = await db.insert(schema.posts).values({ campusId: campus.id, authorId: staying, body: "theirs" }).returning();
    await db.insert(schema.postMedia).values({ postId: p1.id, storageKey: img.key, width: 64, height: 64, position: 0 });
    const [c] = await db.insert(schema.comments).values({ postId: p2.id, authorId: leaving, body: "x" }).returning();
    await db.insert(schema.comments).values({ postId: p2.id, authorId: staying, parentId: c.id, body: "reply" });
    await db.insert(schema.reactions).values({ userId: leaving, targetType: "post", targetId: p2.id, kind: schema.reactionKind.enumValues[0] });
    await db.insert(schema.connections).values({ userLow: low, userHigh: high, requesterId: leaving, status: "accepted" });
    const [conv] = await db.insert(schema.conversations).values({ userLow: low, userHigh: high }).returning();
    await db.insert(schema.messages).values({ id: randomUUID(), conversationId: conv.id, senderId: leaving, body: "x" });
    const group = async (title: string, withFriend: boolean) => {
      const [g] = await db.insert(schema.presentationGroups).values({ campusId: campus.id, ownerId: leaving, title, subject: "s" }).returning();
      await db.insert(schema.presentationGroupMembers).values({ groupId: g.id, userId: leaving, status: "active", respondedAt: new Date() });
      if (withFriend) await db.insert(schema.presentationGroupMembers).values({ groupId: g.id, userId: staying, status: "active", respondedAt: new Date() });
      return g.id;
    };
    const shared = await group("shared", true);
    const alone = await group("alone", false);
    const [act] = await db.insert(schema.moderationActions).values({ moderatorId: leaving, action: "dismiss", targetType: "post", targetId: p2.id, reason: "check" }).returning();

    ok(await D.deleteAccount(leaving, { requireDue: true }), "a due account is deleted");
    ok((await count(sql`select count(*) n from neon_auth."user" where id = ${leaving}`)) === 0, "the sign-in is gone");
    ok((await count(sql`select count(*) n from profiles where user_id = ${leaving}`)) === 0, "the profile is gone");
    ok((await count(sql`select count(*) n from posts where id = ${p1.id}`)) === 0, "their posts are gone");
    ok((await count(sql`select count(*) n from conversations where id = ${conv.id}`)) === 0, "their chats are gone");
    const [after] = await db.select().from(schema.posts).where(eq(schema.posts.id, p2.id));
    ok(after && after.commentCount === 0, "someone else's post stays, with a correct comment count");
    ok((await count(sql`select count(*) n from reactions where target_id = ${p2.id}`)) === 0, "their reactions are gone");
    const gs = await db.select().from(schema.presentationGroups).where(inArray(schema.presentationGroups.id, [shared, alone]));
    ok(gs.length === 1 && gs[0].id === shared && gs[0].ownerId === staying, "a shared group passes to the next member; an empty one goes");
    const [keptAct] = await db.select().from(schema.moderationActions).where(eq(schema.moderationActions.id, act.id));
    ok(keptAct && keptAct.moderatorId === null, "an admin's past decisions stay, without their name");
    await db.delete(schema.moderationActions).where(eq(schema.moderationActions.id, act.id));
    ok((await reachable(img.key)) === 404 && (await reachable(orphan.key)) === 404, "their files are gone, unused ones too");
    ok((await reachable(kept.key)) === 200, "other people's files stay");
    ok((await count(sql`select count(*) n from audit_log where action = 'account.deleted' and target_id = ${leaving}`)) === 1, "the audit log has one entry");

    // ---- limits
    let passed = 0;
    for (let i = 0; i < 12; i++) if (!(await L.overLimit(staying, "post"))) passed++;
    ok(passed === 10, "10 posts an hour, then a stop");
    ok(!(await L.overLimit(waiting, "post")), "one person's limit does not touch another");
    ok(!(await L.overLimit(staying, "comment")), "one kind's limit does not touch another");
    await db.execute(sql`update rate_limits set resets_at = now() - interval '1 second' where bucket like ${`post:3600:${staying}`}`);
    ok(!(await L.overLimit(staying, "post")), "it opens again when the time is up");
    const burst = await Promise.all(Array.from({ length: 60 }, () => L.overLimit(staying, "message")));
    ok(burst.filter((x) => !x).length === 40, "60 messages at the same moment: exactly 40 pass");
    await D.clearOldLimits();
    ok((await count(sql`select count(*) n from rate_limits where resets_at <= now()`)) === 0, "old counters are cleared");
  } finally {
    for (const id of users) {
      await Store.deleteOwnedObjects(id);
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
