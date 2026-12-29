/**
 * Checks live updates and chat privacy with invented students. Never runs on
 * the live database.
 *   node --env-file=<copy.env> --import tsx scripts/live-check.ts
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

const req = createRequire(__filename);
const stub = (path: string, exports: unknown) => {
  req.cache[path] = Object.assign(new (req("node:module"))(path), { loaded: true, exports });
};
let who = "";
stub(req.resolve("server-only"), {});
stub(req.resolve("next/cache"), { revalidatePath() {}, revalidateTag() {}, refresh() {} });
stub(req.resolve("../src/lib/auth/server.ts"), { auth: { getSession: async () => ({ data: { user: { id: who, email: "x@example.com", name: "x", emailVerified: true }, session: {} } }) } });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? "postgres://none/none");
  if (/neon\.tech$/.test(url.hostname) || !/load|check/.test(url.pathname)) throw new Error('Use a separate PostgreSQL server and a database with "check" or "load" in its name.');
  const { db, schema } = await import("../src/db");
  const { sql, eq } = await import("drizzle-orm");
  const { live } = await import("../src/server/live");
  const M = await import("../src/actions/messages");

  let n = 0;
  const ok = (c: unknown, m: string) => {
    assert.ok(c, m);
    n++;
    console.log("ok ", m);
  };
  const [campus] = await db.select().from(schema.campuses).limit(1);
  const users: string[] = [];
  const person = async (name: string) => {
    const id = randomUUID();
    await db.execute(sql`insert into neon_auth."user" (id, name, email, "emailVerified") values (${id}, ${name}, ${`${id}@example.com`}, true)`);
    await db.insert(schema.profiles).values({ userId: id, campusId: campus.id, displayName: name, handle: `lc_${id.slice(0, 8)}`, status: "approved", approvedAt: new Date() });
    users.push(id);
    return id;
  };
  const chat = async (a: string, b: string) => {
    const [userLow, userHigh] = [a, b].sort();
    await db.insert(schema.connections).values({ userLow, userHigh, requesterId: a, status: "accepted" });
    who = a;
    const r = await M.openConversationAction(b);
    assert.ok(r.ok);
    return r.data.id;
  };
  const send = async (from: string, conversationId: string, body: string) => {
    who = from;
    const r = await M.sendMessageAction({ id: randomUUID(), conversationId, body });
    assert.ok(r.ok);
    return r.data.id;
  };
  type Event = { event: string; data: { ids?: string[]; messages?: number; notifications?: number } };
  const watch = (id: string) => {
    const got: Event[] = [];
    const leave = live.join(id, (event, data) => got.push({ event, data: data as Event["data"] }));
    return { got, leave, clear: () => void (got.length = 0), changed: (c: string) => got.some((e) => e.event === "conversations" && e.data.ids!.includes(c)), counts: () => got.filter((e) => e.event === "counts").at(-1)?.data };
  };

  try {
    const [ana, ben, cem] = [await person("Ana"), await person("Ben"), await person("Cem")];
    const ab = await chat(ana, ben);
    const bc = await chat(ben, cem);

    // Privacy: Ana is not in Ben and Cem's chat.
    const secret = await send(ben, bc, "secret");
    who = ana;
    const spy = await M.refreshMessagesAction({ conversationId: ab, ids: [secret] });
    ok(spy.ok && spy.data.length === 0, "a message from a chat you are not in can't be read through your own chat");
    ok(!(await M.refreshMessagesAction({ conversationId: bc, ids: [secret] })).ok, "nor by naming the other chat");
    who = ben;
    const own = await M.refreshMessagesAction({ conversationId: bc, ids: [secret] });
    ok(own.ok && own.data[0]?.body === "secret", "people in the chat still can");

    const [a, b, c] = [watch(ana), watch(ben), watch(cem)];
    await sleep(700);
    ok(a.counts()?.messages === 0 && c.counts()?.messages === 1, "everyone gets their counts on connecting");
    const [r] = await db.select().from(schema.messageReceipts).where(eq(schema.messageReceipts.messageId, secret));
    ok(r.deliveredAt && !r.seenAt, "connecting delivers waiting messages, without marking them seen");
    [a, b, c].forEach((x) => x.clear());

    await sleep(1500);
    ok(!a.got.length && !b.got.length && !c.got.length, "nothing is sent when nothing changes");

    const t0 = Date.now();
    const m1 = await send(ana, ab, "hello");
    while (!b.changed(ab) && Date.now() - t0 < 2000) await sleep(5);
    ok(b.changed(ab), `a new message arrives (${Date.now() - t0} ms)`);
    await sleep(500);
    ok(b.counts()?.messages === 1, "with the new unread count");
    ok(!c.got.length, "someone outside the chat hears nothing");
    who = ana;
    const t = await M.refreshMessagesAction({ conversationId: ab, ids: [m1] });
    ok(t.ok && t.data[0].tick === "delivered" && a.changed(ab), "the sender hears it was delivered");

    const step = async (what: string, act: () => Promise<{ ok: boolean }>, as: string, hears: typeof a) => {
      [a, b, c].forEach((x) => x.clear());
      who = as;
      assert.ok((await act()).ok, what);
      await sleep(500);
      ok(hears.changed(ab) && !c.got.length, what);
    };
    await step("the sender hears it was seen", () => M.markSeenAction(ab), ben, a);
    ok(b.counts()?.messages === 0, "and the reader's unread count goes to zero");
    await step("a reaction arrives", () => M.reactMessageAction({ id: m1, emoji: "👍" }), ben, a);
    await step("removing it arrives", () => M.reactMessageAction({ id: m1, emoji: null }), ben, a);
    await step("an edit arrives", () => M.editMessageAction({ id: m1, body: "hello!" }), ana, b);
    await step("a deletion arrives", () => M.deleteMessageAction({ id: m1, forAll: true }), ana, b);

    [a, b, c].forEach((x) => x.clear());
    await db.insert(schema.notifications).values({ userId: cem, kind: "comment" });
    await sleep(500);
    ok(c.counts()?.notifications === 1 && !a.got.length, "a notification reaches only its owner");

    // The listening connection is cut, as when a database restarts.
    [a, b, c].forEach((x) => x.clear());
    await db.execute(sql`select pg_terminate_backend(pid) from pg_stat_activity where query ilike 'listen%' and datname = current_database()`);
    await sleep(100);
    await send(ana, ab, "while away");
    await sleep(2500);
    ok(b.got.some((e) => e.event === "resync") && b.counts()?.messages === 1, "after a lost connection it reconnects and catches up");
    b.clear();
    await send(ana, ab, "back");
    await sleep(500);
    ok(b.changed(ab), "and live updates continue");

    b.leave();
    b.clear();
    await send(ana, ab, "gone");
    await sleep(500);
    ok(!b.got.length, "nothing is sent to someone who left");
    [a, c].forEach((x) => x.leave());
  } finally {
    for (const id of users) await db.execute(sql`delete from neon_auth."user" where id = ${id}`);
  }
  console.log(`\n${n} checks passed`);
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
