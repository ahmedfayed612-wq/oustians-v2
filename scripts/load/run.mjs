/**
 * Simulates students using Oustians at the same time, against a copy.
 *   node scripts/load/run.mjs --users 800 --seconds 60 [--mode busy|idle] [--build DIR] [--ramp 60] [--url http://127.0.0.1:3000,http://127.0.0.1:3001]
 *
 * Everyone arrives during the ramp, then the measuring starts. Several urls are
 * several copies of the server sharing one database.
 *
 * Every simulated student loads the home page, keeps the live connection open,
 * and then does something every 5 to 15 seconds: scroll, react, comment, post,
 * open a chat, send a message, look at events. Pages follow up exactly as the
 * browser code does. "idle" only keeps the app open.
 */
import http from "node:http";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { randomUUID, createHash } from "node:crypto";
import { parseArgs } from "node:util";
import pg from "pg";

const { values: o } = parseArgs({
  options: {
    users: { type: "string", default: "800" },
    seconds: { type: "string", default: "60" },
    ramp: { type: "string", default: "60" },
    mode: { type: "string", default: "busy" },
    url: { type: "string", default: "http://127.0.0.1:3000" },
    build: { type: "string", default: "." },
    db: { type: "string", default: process.env.DATABASE_URL ?? "" },
  },
});
const N = +o.users;
const urls = o.url.split(",").map((u) => new URL(u));
for (const h of [...urls.map((u) => u.hostname), new URL(o.db).hostname])
  if (/vercel\.app$|neon\.tech$/.test(h)) throw new Error("This is only for a copy, never the live app or its database.");
if (!/load/.test(new URL(o.db).pathname)) throw new Error('The database name must contain "load".');

const manifest = JSON.parse(readFileSync(`${o.build}/.next/server/server-reference-manifest.json`, "utf8"));
const actionId = {};
for (const [id, a] of Object.entries(manifest.node)) actionId[a.exportedName ?? Object.values(a.workers)[0].exportedName] = id;
if (!actionId.loadFeedAction) throw new Error("Could not find the server actions in the build.");

/** The version before the live-update work, for comparison. */
const OLD = !actionId.newPostsAction;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = (i) => createHash("md5").update(`u${i}`).digest("hex").replace(/(.{8})(.{4}).(.{3}).(.{3})(.{12})/, "$1-$2-4$3-8$4-$5");
const pick = (a) => a[Math.floor(Math.random() * a.length)];

let measuring = false;
let stopping = false;
const times = {};
const errors = {};
let arrivalErrors = 0;
const note = (kind, ms) => measuring && (times[kind] ??= []).push(ms);
const failed = (kind, why) => !measuring ? void (stopping || arrivalErrors++) : (errors[`${kind}: ${why}`] = (errors[`${kind}: ${why}`] ?? 0) + 1);
const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
const sentAt = new Map(); // conversation -> when the last message was sent, and by whom

class Student {
  constructor(i, chats) {
    this.id = uid(i);
    this.base = urls[i % urls.length];
    this.chats = chats;
    this.cookies = new Map([["__Secure-neon-auth.session_token", this.id]]);
    this.where = "home";
    this.posts = [];
    this.cursor = null;
  }
  cookie() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  request(kind, method, path, headers = {}, body, wantBody = false, retried = false) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const req = http.request(
        { agent, host: this.base.hostname, port: this.base.port, method, path, headers: { cookie: this.cookie(), "accept-encoding": "gzip", ...headers, ...(body ? { "content-length": Buffer.byteLength(body) } : {}) } },
        (res) => {
          for (const c of res.headers["set-cookie"] ?? []) {
            const [, k, v] = /^([^=]+)=([^;]*)/.exec(c);
            this.cookies.set(k, v);
          }
          const parts = [];
          res.on("data", (d) => wantBody && parts.push(d));
          res.on("error", () => resolve(null));
          res.on("end", () => {
            note(kind, performance.now() - t0);
            if (res.statusCode >= 300) {
              failed(kind, res.statusCode);
              return resolve(null);
            }
            const buf = Buffer.concat(parts);
            resolve(wantBody ? (res.headers["content-encoding"] === "gzip" ? gunzipSync(buf) : buf).toString() : "");
          });
        },
      );
      req.setTimeout(30000, () => req.destroy(new Error("timeout")));
      req.on("error", (e) => {
        // The server closed an idle connection just as we reused it. Browsers retry this too.
        if (e.code === "ECONNRESET" && req.reusedSocket && !retried) return resolve(this.request(kind, method, path, headers, body, wantBody, true));
        if (!stopping) failed(kind, e.message === "timeout" ? "no answer in 30 s" : (e.code ?? e.message));
        resolve(null);
      });
      req.end(body);
    });
  }
  async action(name, ...args) {
    const text = await this.request(name, "POST", this.where === "home" ? "/" : this.where, { "next-action": actionId[name], accept: "text/x-component", "content-type": "text/plain;charset=UTF-8", origin: this.base.origin }, JSON.stringify(args), true);
    if (text === null) return null;
    const ok = text.includes('"ok":true');
    if (!ok) failed(name, /"error":"([^"]+)"/.exec(text)?.[1] ?? "no result");
    return ok ? text : null;
  }
  /** Moving inside the app fetches only the data for the next page, as Next.js does. */
  page(kind, path, want) {
    return this.request(kind, "GET", `${path}?_rsc=${rscKey}`, { rsc: "1", accept: "*/*" }, undefined, want);
  }
  readFeed(text) {
    if (!text) return;
    this.cursor = /\\?"(?:initialCursor|nextCursor)\\?":\\?"([^"\\]+)/.exec(text)?.[1] ?? null;
    this.posts = [...new Set([...text.matchAll(/\\?"id\\?":\\?"([0-9a-f-]{36})\\?",\\?"body\\?"/g)].map((m) => m[1]))];
  }
  live() {
    if (stopping) return;
    const t0 = performance.now();
    const again = () => !stopping && setTimeout(() => this.live(), 3000 + Math.random() * 3000);
    const req = http.request({ agent: false, host: this.base.hostname, port: this.base.port, path: "/api/live", headers: { cookie: this.cookie(), accept: "text/event-stream" } }, (res) => {
      if (res.statusCode !== 200) {
        failed("live", res.statusCode);
        res.resume();
        return again();
      }
      let buf = "";
      let first = true;
      res.setEncoding("utf8");
      res.on("data", (d) => {
        if (first) note("live connect", performance.now() - t0);
        first = false;
        buf += d;
        for (let i; (i = buf.indexOf("\n\n")) >= 0; buf = buf.slice(i + 2)) {
          const [, event, data] = /event: (\w+)\ndata: (.*)/.exec(buf.slice(0, i)) ?? [];
          if (event === "conversations") this.onConversations(JSON.parse(data).ids);
        }
      });
      res.on("error", () => {});
      res.on("close", again);
    });
    req.on("error", (e) => {
      if (!stopping) failed("live", e.code ?? e.message);
      again();
    });
    req.end();
    this.stream = req;
  }
  onConversations(ids) {
    for (const id of ids) {
      const s = sentAt.get(id);
      if (s && s.by !== this.id && !s.got.has(this.id)) {
        s.got.add(this.id);
        note("message reaches the other phone", performance.now() - s.at);
      }
    }
    if (!this.where.startsWith("/messages")) return;
    this.soon("list", 1000, () => this.action("listConversationsAction"));
    const open = this.where.slice(10);
    if (!ids.includes(open)) return;
    this.soon("chat", 500, () => this.action("loadMessagesAction", { conversationId: open }));
    // The old browser code also asked again for its own unseen messages every time.
    if (OLD && this.sent?.length) void this.action("refreshMessagesAction", { conversationId: open, ids: this.sent.slice(-20) });
  }
  /** atMostEvery() in use-live.ts. */
  soon(what, gap, fn) {
    if (OLD) return void fn();
    const w = (this.waits ??= {});
    if (w[what]) return void (w[what].again = fn);
    void fn();
    w[what] = {};
    setTimeout(() => {
      const { again } = w[what];
      w[what] = null;
      if (again && !stopping) this.soon(what, gap, again);
    }, gap);
  }
  async poll() {
    await sleep(Math.random() * 45000);
    while (!stopping) {
      if (this.where === "home") {
        if (!OLD) await this.action("newPostsAction", this.since ?? new Date().toISOString());
        else await this.action("loadFeedAction", null, "$undefined");
      }
      await sleep(45000);
    }
  }
  async home() {
    this.where = "home";
    this.since = new Date().toISOString();
    this.readFeed(await this.page("open home", "/", true));
    this.seen();
  }
  seen() {
    if (this.posts.length) void this.request("mark posts seen", "POST", "/api/views", { "content-type": "application/json" }, JSON.stringify({ ids: this.posts.slice(0, 8) }));
  }
  async step() {
    const r = Math.random();
    if (this.where.startsWith("/messages") && r < 0.6) {
      const open = this.where.slice(10);
      const id = randomUUID();
      (this.sent ??= []).push(id);
      sentAt.set(open, { at: performance.now(), by: this.id, got: new Set() });
      return this.action("sendMessageAction", { id, conversationId: open, body: "Are you coming to the lecture?", replyToId: null });
    }
    if (r < 0.32 && this.where === "home" && this.cursor) {
      this.readFeed(await this.action("loadFeedAction", this.cursor, "$undefined"));
      return this.seen();
    }
    if (r < 0.52 || !this.posts.length) return this.home();
    if (r < 0.62) return this.action("reactAction", { targetType: "post", targetId: pick(this.posts), kind: "fire" });
    if (r < 0.65) return this.action("addCommentAction", { postId: pick(this.posts), body: "Good luck everyone" });
    if (r < 0.66) return this.action("createPostAction", { id: randomUUID(), body: "Anyone at the library?", images: [], poll: null });
    if (r < 0.7) return this.page("open a post", `/p/${pick(this.posts)}`);
    if (r < 0.78) {
      this.where = "/events";
      return this.page("open events", "/events");
    }
    if (r < 0.82) {
      this.where = "/notifications";
      return this.page("open notifications", "/notifications");
    }
    if (!this.chats.length) return this.home();
    this.where = `/messages/${pick(this.chats)}`;
    return this.page("open a chat", this.where);
  }
  async run(delay) {
    await sleep(delay);
    const html = await this.request("first load", "GET", "/", { accept: "text/html" }, undefined, true);
    this.readFeed(html);
    this.live();
    if (o.mode === "idle") return;
    void this.poll();
    await sleep(Math.random() * 10000);
    while (!stopping) {
      await this.step();
      await sleep(5000 + Math.random() * 10000);
    }
  }
}

// Next.js checks this parameter against the request's headers and redirects to the right one.
const rscKey = await new Promise((resolve, reject) =>
  http.get({ host: urls[0].hostname, port: urls[0].port, path: "/auth/sign-in?_rsc=x", headers: { rsc: "1" } }, (r) => (r.resume(), resolve(new URL(r.headers.location ?? "/?_rsc=x", urls[0]).searchParams.get("_rsc") ?? ""))).on("error", reject),
);
const db = new pg.Client(o.db);
await db.connect();
const ids = Array.from({ length: N }, (_, i) => uid(i));
const { rows } = await db.query(
  `select user_id, array_agg(conversation_id) as c from conversation_members m where user_id = any($1) and (select count(*) from conversation_members x where x.conversation_id = m.conversation_id and x.user_id = any($1)) > 1 group by 1`,
  [ids],
);
const chats = new Map(rows.map((r) => [r.user_id, r.c]));
const queries = async () =>
  (await db.query(`select coalesce(sum(calls), 0)::float8 as calls, coalesce(sum(total_exec_time), 0) as ms from pg_stat_statements s join pg_database d on d.oid = s.dbid where d.datname = current_database()`)).rows[0];

const students = ids.map((id, i) => new Student(i, (chats.get(id) ?? []).slice(0, 3)));
students.forEach((s, i) => void s.run((i / N) * +o.ramp * 1000));
await sleep((+o.ramp + 8) * 1000);
const q0 = await queries();
measuring = true;
const t0 = performance.now();
const cpu0 = process.cpuUsage();
await sleep(+o.seconds * 1000);
measuring = false;
const secs = (performance.now() - t0) / 1000;
const q1 = await queries();
const cpu = process.cpuUsage(cpu0);
stopping = true;

const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const table = {};
let total = 0;
let all = [];
for (const [k, v] of Object.entries(times).sort()) {
  v.sort((a, b) => a - b);
  if (k !== "message reaches the other phone" && k !== "live connect") {
    total += v.length;
    all = all.concat(v);
  }
  table[k] = { count: v.length, "p50 ms": Math.round(q(v, 0.5)), "p95 ms": Math.round(q(v, 0.95)), "p99 ms": Math.round(q(v, 0.99)), "max ms": Math.round(v.at(-1)) };
}
all.sort((a, b) => a - b);
if (all.length) table["ALL REQUESTS"] = { count: total, "p50 ms": Math.round(q(all, 0.5)), "p95 ms": Math.round(q(all, 0.95)), "p99 ms": Math.round(q(all, 0.99)), "max ms": Math.round(all.at(-1)) };
console.table(table);
const bad = Object.values(errors).reduce((a, b) => a + b, 0);
console.log(`${N} people, ${o.mode}, ${secs.toFixed(0)} s: ${(total / secs).toFixed(1)} requests/s, ${bad} errors (${arrivalErrors} more while people were arriving)`, errors);
console.log(`Database: ${((q1.calls - q0.calls) / secs).toFixed(0)} queries/s, ${((q1.ms - q0.ms) / secs / 1000).toFixed(2)} seconds of query work per second`);
console.log(`Load generator used ${((cpu.user + cpu.system) / 1e6 / secs).toFixed(2)} cores`);
process.exit(0);
