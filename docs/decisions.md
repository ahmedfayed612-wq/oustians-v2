# Engineering decisions (V2 web)

Product decisions D-01 to D-15 live in `product-design/08-open-decisions.md`. These are the build decisions.

## DEC-001 Neon instead of Supabase (19 Dec 2026)
Ahmed asked for a fresh backend on a new Neon project. Project `oustians-v2` (Frankfurt) provides Postgres, Neon Auth (managed Better Auth, email + password with 6-digit email codes) and a private object-storage bucket for media.

## DEC-002 Authorization in server code, not RLS
The browser never talks to the database. Every read goes through `src/server/*` and every write through a server action in `src/actions/*`, which checks the signed-in member (`memberOrThrow`, `adminOrThrow`) and visibility rules (`canSeeAuthor`, blocks, private accounts) in SQL. Database triggers enforce the invariants that must hold under concurrency: event capacity, group size (owner + 10), one comment level, counters, append-only audit log.

## DEC-003 No invite codes
Sign-up is email/password, email code, profile, then manual admin approval. Up to 3 resubmissions after a rejection (campus setting `maxResubmissions`).

## DEC-004 Next.js 16 with cacheComponents off
Every page is per-member and dynamic, so the partial-prerendering cache adds risk without benefit at launch.

## DEC-005 Live updates over server-sent events
`/api/live` streams unread counts and changed conversations once a second, using the database clock. Opening the stream marks messages as delivered. Good for launch scale; move to Neon Realtime or a WebSocket function if load requires it.

## DEC-006 Media
Uploads go through `/api/uploads`, are checked and re-encoded to WebP with metadata stripped (sharp), and are served by short-lived signed URLs. Posts accept only keys the author uploaded.

## Admin bootstrap
`npm run admin -- grant you@example.com` approves an account and makes it admin, with an audit entry.
