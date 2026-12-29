import "server-only";
import { sql } from "drizzle-orm";
import { db, directClient } from "@/db";
import { unreadCountsFor } from "./counts";

/**
 * Live updates for everyone connected to this copy of the server.
 *
 * Triggers (drizzle/0006) announce each change with NOTIFY. One database
 * connection listens, whatever the number of people, and changes that arrive
 * close together are answered with one query. With nothing happening, the only
 * work is a check of all unread counts once a minute, in case one was missed.
 */
export type Send = (event: "counts" | "conversations" | "resync", data: unknown) => void;
type Person = { send: Send; last: string };

const GATHER_MS = 150;
const CHECK_MS = 60_000;
/** While the listening connection is down, fall back to checking this often. */
const CHECK_DOWN_MS = 5_000;
const LINGER_MS = 30_000;
const BATCH = 500;

function createHub() {
  const people = new Map<string, Set<Person>>();
  let counts = new Set<string>();
  let arrived = new Set<string>();
  let changed = new Map<string, Set<string>>();
  let gathering = false;
  let listener: ReturnType<typeof directClient> | null = null;
  let up = false;
  let retryMs = 1000;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let linger: ReturnType<typeof setTimeout> | undefined;
  let checker: ReturnType<typeof setTimeout> | undefined;

  const tell = (user: string, event: Parameters<Send>[0], data: unknown) => people.get(user)?.forEach((p) => p.send(event, data));

  function gather() {
    if (gathering) return;
    gathering = true;
    setTimeout(async () => {
      const now = { counts, arrived, changed };
      counts = new Set();
      arrived = new Set();
      changed = new Map();
      gathering = false;
      now.changed.forEach((ids, user) => tell(user, "conversations", { ids: [...ids] }));
      try {
        await Promise.all([deliver([...now.arrived]), sendCounts([...now.counts])]);
      } catch (e) {
        console.error("[live]", e); // the next check puts it right
      }
    }, GATHER_MS);
  }

  /** They are online, so what was sent to them has been delivered. Rows being marked as seen right now are left to that. */
  async function deliver(users: string[]) {
    for (let i = 0; i < users.length; i += BATCH)
      await db.execute(sql`
        update message_receipts r set delivered_at = now()
        from (select message_id, user_id from message_receipts
              where user_id = any(${sql.param(users.slice(i, i + BATCH))}::uuid[]) and delivered_at is null
              for update skip locked) x
        where r.message_id = x.message_id and r.user_id = x.user_id`);
  }

  /** Sends counts to those whose counts are not what they last heard. */
  async function sendCounts(users: string[], alsoResync = false) {
    for (let i = 0; i < users.length; i += BATCH) {
      for (const [user, c] of await unreadCountsFor(users.slice(i, i + BATCH))) {
        const key = JSON.stringify(c);
        people.get(user)?.forEach((p) => {
          if (p.last === key) return;
          p.last = key;
          p.send("counts", c);
          if (alsoResync) p.send("resync", {});
        });
      }
    }
  }

  function onNotify(payload = "") {
    const [kind, conversation, list = ""] = payload.split("|");
    for (const user of list.split(",")) {
      if (!people.has(user)) continue;
      if (kind === "n") counts.add(user);
      else {
        const ids = changed.get(user) ?? new Set();
        changed.set(user, ids.add(conversation));
        if (kind === "m") arrived.add(user);
      }
      gather();
    }
  }

  function check() {
    clearTimeout(checker);
    checker = setTimeout(
      async () => {
        try {
          if (up && listener) {
            // A connection can die without saying so.
            const c = listener;
            const answer = await Promise.race([c.query("select 1").then(() => true), new Promise<false>((r) => setTimeout(() => r(false), 10_000))]);
            if (!answer) dropped(c);
          }
          await sendCounts([...people.keys()], !up);
        } catch (e) {
          console.error("[live]", e);
        }
        if (people.size) check();
      },
      up ? CHECK_MS : CHECK_DOWN_MS,
    );
  }

  function dropped(c: typeof listener) {
    if (!c || c !== listener) return;
    listener = null;
    up = false;
    c.end().catch(() => {});
    if (!people.size) return;
    clearTimeout(retry);
    retry = setTimeout(listen, retryMs);
    retryMs = Math.min(retryMs * 2, 30_000);
    check();
  }

  async function listen() {
    if (listener) return;
    const c = directClient();
    listener = c;
    c.on("notification", (m) => onNotify(m.payload));
    c.on("error", (e) => {
      console.error("[live] listening connection lost", e.message);
      dropped(c);
    });
    c.on("end", () => dropped(c));
    try {
      await c.connect();
      await c.query("listen oustians_live");
      if (listener !== c) return;
      up = true;
      const again = retryMs > 1000;
      retryMs = 1000;
      check();
      // Whatever happened while nobody was listening.
      for (const user of people.keys()) {
        counts.add(user);
        arrived.add(user);
        if (again) tell(user, "resync", {});
      }
      gather();
    } catch (e) {
      console.error("[live] could not listen", e);
      dropped(c);
    }
  }

  return {
    /** Starts live updates for one open app. Returns the function that stops them. */
    join(user: string, send: Send) {
      const person: Person = { send, last: "" };
      const mine = people.get(user) ?? new Set();
      people.set(user, mine.add(person));
      clearTimeout(linger);
      if (!listener) {
        clearTimeout(retry);
        void listen();
      }
      if (people.size === 1) check();
      counts.add(user);
      arrived.add(user);
      gather();
      return () => {
        mine.delete(person);
        if (mine.size || people.get(user) !== mine) return;
        people.delete(user);
        if (people.size) return;
        // Nobody left: let go, so a database that sleeps when idle can sleep.
        clearTimeout(checker);
        clearTimeout(linger);
        linger = setTimeout(() => {
          const c = listener;
          listener = null;
          up = false;
          c?.end().catch(() => {});
        }, LINGER_MS);
      };
    },
  };
}

const g = globalThis as unknown as { oustiansLive?: ReturnType<typeof createHub> };
export const live = (g.oustiansLive ??= createHub());
