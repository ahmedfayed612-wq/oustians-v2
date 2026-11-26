# Oustians V2 — Architecture (Phase 1)

## Stack
- Next.js 16 App Router, React 19, TypeScript strict
- Tailwind CSS v4, shadcn/ui, Radix UI, Lucide React, framer-motion
- Supabase (PostgreSQL, Auth, Storage), @supabase/ssr
- next-intl (en/ar), Zod, class-variance-authority, clsx, tailwind-merge

## Directory structure (feature-based)
```
src/
  app/              — App Router routes ([locale], admin, api)
  components/       — ui (shadcn), layout, shared
  features/         — auth, invitations, profiles, approvals, roles, administration, audit
  lib/              — supabase, auth, validation, utils
  i18n/             — next-intl config
  messages/         — en.json, ar.json
  types/            — database.ts
```

## Auth & session model
- Supabase Auth is the authority.
- `@supabase/ssr` `createServerClient` (Server Components/middleware) and `createBrowserClient` (Client Components).
- Service-role key NEVER in browser code; only server-side/bootstrap scripts.

## Database
- 10 tables: campuses, campus_faculties, profiles, invite_codes, invite_redemptions,
  approval_events, role_badges, profile_badges, admin_memberships, audit_log.
- UUID PKs, FKs, unique constraints, indexes, UTC timestamps.
- RLS enabled on all tables; default-deny; selective policies.
- `is_admin()` / `is_super_admin()` / `my_profile_id()` helper functions.

## Authorization contract
Centralized server-side authorization. Admin actions (invites, approve/reject,
suspend/restore, badge assignment) are protected by `is_admin()` / `is_super_admin()`
in API routes and RLS. Users cannot modify their own status, account type, or badges.

## Internationalization
- next-intl with `en` (LTR) and `ar` (RTL).
- `html` lang/dir set per locale; logical CSS properties.
