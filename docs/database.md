# Oustians V2 — Database (Phase 1)

## Entities
- campuses — Obour University record
- campus_faculties — faculties within a campus
- profiles — extends auth.users; account_type, status, faculty, bio, avatar/cover, badges, privacy
- invite_codes — gated registration codes (max_uses, expires_at, is_active)
- invite_redemptions — audit of code usage
- approval_events — append-only status change log
- role_badges — configurable verified badges
- profile_badges — profile ⇄ badge assignments
- admin_memberships — super_admin / admin membership
- audit_log — append-only administrative actions

## Constraints
- UUID primary keys
- Foreign keys with ON DELETE CASCADE / SET NULL
- Unique constraints (username, invite code, campus+faculty code, profile+badge)
- Check constraints on account_type, status, language, category, role
- Indexes on frequently filtered columns

## RLS
Enabled on all tables. Default-deny; selective policies. Admin helper functions
`is_admin()`, `is_super_admin()`, `my_profile_id()`.

## Migrations
- `0001_initial_schema.sql` — tables
- `0002_rls_policies.sql` — RLS + policies
- `seed.sql` — OUST campus, faculties, role badges
