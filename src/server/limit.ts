import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { fail } from "./action";

const MIN = 60;
const HOUR = 3600;
const DAY = 86400;

/** Spam limits: at most [times, per seconds]. Set well above normal use. */
export const LIMITS = {
  post: [[10, HOUR], [30, DAY]],
  edit: [[30, HOUR]],
  vote: [[60, MIN]],
  comment: [[20, 5 * MIN], [300, DAY]],
  reaction: [[60, MIN]],
  message: [[40, MIN], [1500, DAY]],
  connect: [[40, HOUR], [100, DAY]],
  upload: [[60, HOUR], [150, DAY]],
  story: [[20, DAY]],
  event: [[5, HOUR], [10, DAY]],
  group: [[10, DAY]],
  groupInvite: [[60, DAY]],
  report: [[30, DAY]],
  // Before sign-in: by email, or by network address. A whole campus can share
  // one address, so those are generous.
  codeEmail: [[5, 15 * MIN], [15, DAY]],
  codeCheck: [[10, 15 * MIN]],
  signUpAddress: [[150, HOUR]],
  codeAddress: [[300, HOUR]],
  authApiAddress: [[60, 10 * MIN]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;

/** Counts one use and fails with "rate_limited" when someone is over a limit. */
export async function limit(who: string, what: keyof typeof LIMITS, uses = 1) {
  for (const [max, seconds] of LIMITS[what]) {
    const { rows } = await db.execute<{ count: number }>(sql`
      insert into rate_limits as r (bucket, count, resets_at)
      values (${`${what}:${seconds}:${who}`}, ${uses}, now() + make_interval(secs => ${seconds}))
      on conflict (bucket) do update set
        count = case when r.resets_at <= now() then excluded.count else r.count + excluded.count end,
        resets_at = case when r.resets_at <= now() then excluded.resets_at else r.resets_at end
      returning count`);
    if (rows[0].count > max) fail("rate_limited");
  }
}

/** For forms that work before sign-in: true when over the limit. */
export async function overLimit(who: string, what: keyof typeof LIMITS) {
  try {
    await limit(who, what);
    return false;
  } catch (e) {
    if (e instanceof Error && e.message === "rate_limited") return true;
    throw e;
  }
}

const hash = (s: string) => createHash("sha256").update(s).digest("base64url").slice(0, 22);
export const emailKey = (email: string) => hash(email.toLowerCase());

/** The caller's network address as Vercel reports it, hashed so it is never stored. */
export async function addressKey() {
  return hash((await headers()).get("x-real-ip") ?? "unknown");
}
