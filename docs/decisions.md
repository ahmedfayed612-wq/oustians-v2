# Oustians V2 — Design Decisions

## Supabase SSR client separation
Server Components and middleware use `createServerClient` (cookies from `next/headers` / `request.cookies`).
Client Components use `createBrowserClient`. Service-role key never exposed to browser.

## Middleware locale handling
Redirects root to `/<locale>`, sets a `locale` cookie for next-intl, refreshes Supabase session.
Degrades gracefully when Supabase env vars are missing.

## Authorization
Centralized via Postgres RLS policies + `is_admin()`/`is_super_admin()` SQL helpers.
API routes re-check authorization independently of frontend. No client-side trust.

## Super-admin provisioning
One-time server-side bootstrap using an existing Supabase Auth user UUID supplied by the
project owner. Never auto-promotes the first registrant.

## next-intl
`[locale]` route segment. `en` default LTR, `ar` RTL. Locale cookie persists preference.
