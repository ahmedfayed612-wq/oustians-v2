# Engineering decisions (V2 web)

Product decisions D-01 to D-15 live in `product-design/08-open-decisions.md`. These are the build decisions.

## DEC-001 Neon instead of Supabase (19 Dec 2026)
Ahmed asked for a fresh backend on a new Neon project. Project `oustians-v2` (Frankfurt) provides Postgres, Neon Auth (managed Better Auth, email + password with 6-digit email codes) and a private object-storage bucket for media.

## DEC-002 Authorization in server code, not RLS
The browser never talks to the database. Every read goes through `src/server/*` and every write through a server action in `src/actions/*`, which checks the signed-in member (`memberOrThrow`, `adminOrThrow`) and visibility rules (`canSeeAuthor`, blocks, private accounts) in SQL. Database triggers enforce the invariants that must hold under concurrency: event capacity, group size (owner + 10), one comment level, counters, append-only audit log.

## DEC-003 No invite codes
Sign-up is email/password, email code, then profile. Manual approval was part of this until DEC-007.

## DEC-004 Next.js 16 with cacheComponents off
Every page is per-member and dynamic, so the partial-prerendering cache adds risk without benefit at launch.

## DEC-005 Live updates over server-sent events
`/api/live` streams unread counts and changed conversations once a second, using the database clock. Opening the stream marks messages as delivered. Good for launch scale; move to Neon Realtime or a WebSocket function if load requires it.

## DEC-006 Media
Uploads go through `/api/uploads`, are checked and re-encoded to WebP with metadata stripped (sharp), and are served by short-lived signed URLs. Posts accept only keys the author uploaded.

## DEC-007 No approval step (22 Dec 2026)
Ahmed asked for people to enter directly. Saving the profile for the first time sets the account to `approved`. The `pending` and `rejected` enum values, `approval_events` and `maxResubmissions` remain in the database but nothing uses them. Because anyone can now pick "faculty" or "staff", the badge depends on `profiles.role_verified`, which an admin turns on under Members. Consequence: anyone with a working email address can join.

## DEC-008 Account deletion
Vercel calls `/api/cron/daily` at 02:00 UTC. It deletes accounts whose 14 days are over: removing the auth user cascades to everything they made, their stored files are removed, and groups they owned pass to the longest-standing active member. The audit log keeps one entry with the account id only. The route needs no secret because it only does work that is already due; setting `CRON_SECRET` in Vercel closes it to other callers.

## DEC-009 Spam limits
`src/server/limit.ts` counts uses per person in the `rate_limits` table, and per email or hashed network address before sign-in. The numbers are in `LIMITS`. Address limits are high because a campus can share one address. Check with `scripts/accounts-check.ts` against a copy of the database.

## DEC-010 Big photos
Vercel refuses requests over 4.5 MB, so `shrinkImage` in `src/lib/upload.ts` scales photos over 1.5 MB down to 2048 px in the browser before sending.

## Admin bootstrap
`npm run admin -- grant you@example.com` approves an account and makes it admin, with an audit entry.
