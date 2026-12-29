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
`/api/live` streams unread counts and changed conversations. Until 29 Dec 2026 every open app asked the database once a second. Now triggers announce changes with `NOTIFY` (ids only, never text), and `src/server/live.ts` keeps one listening connection per copy of the server and passes changes on to the people connected to it. Nothing changing means no queries, apart from one check of all counts a minute. If the listening connection drops, it checks every 5 seconds until it is back, then tells browsers to fetch again. It needs only PostgreSQL, so it works the same on Neon and on a university server. `DATABASE_URL_UNPOOLED` must be set and must not go through a transaction pooler, which forgets who is listening. Opening the stream marks messages as delivered.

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

## DEC-011 Editing posts
Authors can change the text and photo descriptions at any time; photos cannot be swapped. The earlier text goes to `post_edits`, which only admins see, on a report. A poll's question locks after the first vote.

## DEC-012 Polls
A poll is a post with 2 to 4 choices that runs 1, 3 or 7 days. One vote each, changeable until it closes. The server sends counts only to the author, to people who voted, and to everyone once it closes. Other members never see who chose what.

## DEC-013 Group chat
Every presentation group has one row in `conversations` (`group_id`). Database triggers keep its members equal to the owner plus active members, so no action has to remember to. Ticks turn to delivered or seen when every current member has reached that point. Archiving makes the chat read-only. A block hides nothing inside a group both people are in.

## DEC-014 Search
Posts and events match when every word appears, using the same Arabic letter folding as names, with trigram indexes. Privacy and blocks apply as in the feed.

## DEC-015 Shared links and the welcome page
Signed-out visitors to `/` see `/welcome`; any other link goes to sign-in and opens afterwards, also after a new sign-up (`oust_next` cookie, one hour). Link previews are the same for every page, so they never reveal names or posts. `robots.txt` allows only the welcome and sign-in pages.

Check DEC-011 to DEC-014 with `scripts/social-check.ts` against a copy of the database.

## DEC-016 Ready for 800 people at once (29 Dec 2026)
Aim: 4,000 members with 800 online. Besides DEC-005:
- Reaction, comment and view counts used by For you are the same for every reader, so they are counted once every 30 seconds into `post_stats` instead of on every visit. The formula is unchanged.
- The "new posts" button asks only for newer posts (`newPostsAction`), not the whole feed.
- `posts_feed_idx`, `posts_author_idx` and `notifications_user_idx` sorted nulls last, which no query asks for, so Latest read every post ever made. They now match the queries.
- The order of suggested people is kept for five minutes per person; who may be suggested is still checked every time.
- Photo links are reused for five minutes, so they last 15 to 20 minutes instead of exactly 15.
- `src/db/index.ts` uses the Neon driver for Neon and the ordinary PostgreSQL driver for any other server. `DATABASE_POOL_MAX` sets connections per copy of the server.

Migration 0006 must run before this code goes live: without `post_stats` the home page fails. The older code works with the migration in place, so running it first is safe.

Check with `scripts/live-check.ts`, and load test with `scripts/load/` (see its README), always on a copy.

## DEC-017 Browser protections (29 Dec 2026)
`src/proxy.ts` sends a content policy with every page: only scripts carrying that page view's nonce run, photos load only from this site and `S3_ENDPOINT`, and no other site may show the app in a frame. Fixed headers are in `next.config.ts`. Every page is therefore rendered per request (`/offline` too). Anything new that loads from another site, such as a map, video or analytics, has to be added to the policy first, or the browser blocks it.

## DEC-018 Gaps closed after the attack tests (29 Dec 2026)
- After a block, the other person can no longer edit an old message or add a reaction in the 1:1 chat, and invitations to a group between the two are withdrawn. A block still hides nothing inside a group both people are already in (DEC-013).
- A chat message only accepts the six reactions the app offers.
- `/api/auth` only answers GET. Its sign-in route let a script guess passwords without the pause after five wrong ones. Anything new that needs another method there must bring its own limit.
- Sign-in attempts are also counted per email before the password is checked (20 in 15 minutes), and a wrong guess can no longer lift a running pause.

## Admin bootstrap
`npm run admin -- grant you@example.com` approves an account and makes it admin, with an audit entry.
