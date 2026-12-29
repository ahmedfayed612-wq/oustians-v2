# Load test

Simulates students using the app at the same time. Only for a copy: the scripts refuse Neon, the live site, and any database without "load" in its name.

1. Have a separate PostgreSQL server with `pg_stat_statements` in `shared_preload_libraries`, then fill a database with 4,000 invented students:
   `scripts/load/prepare.sh postgres://postgres@127.0.0.1:5433` and `create extension pg_stat_statements` in it.
2. Start the stand-in for sign-in: `node scripts/load/auth-stub.mjs`
3. Point `.env.local` at the copy (`NEON_AUTH_BASE_URL=http://127.0.0.1:4100`, any `S3_*` values), run `npx next build`, and start one copy of the server per spare core: `npx next start -p 3000`, `-p 3001`, ...
4. `DATABASE_URL=... node scripts/load/run.mjs --users 800 --url http://127.0.0.1:3000,http://127.0.0.1:3001`

Photos themselves are not downloaded, uploads and sign-up are not simulated, and the network between phone and server is not included.

## Results, 29 Dec 2026

One 4-core machine running everything: 3 copies of the server, PostgreSQL 16 and the simulated students. Everyone arrives within 60 seconds.

| | Before | After | After, 1,200 people |
|---|---|---|---|
| Requests answered per second | 2.4 | 232 | 180 |
| Half of requests within | 20 s | 0.12 s | 3.2 s |
| 95% of requests within | 52 s | 0.63 s | 16 s |
| No answer in 30 s | 722 | 0 | 0 |
| Database queries per second, 800 apps open and nobody doing anything | 395 (saturated) | 0 in the 20 s measured | |
| Machine busy | 100% | 84% | 91% |
