# Oustians V2

Premium private university social platform for Obour University (OUST), Egypt.

## Phase 1 scope
University & faculty foundation, invitation-code system, authentication, email
verification, profile onboarding & management, account approval workflow,
administrator dashboard, account types & verified badges, secure super-admin
provisioning, administrative audit logs, basic account data export & deletion.

## Stack
Next.js 16 App Router · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui ·
Supabase · next-intl · framer-motion · Vitest · Playwright · pgTAP

## Getting started
```bash
cp .env.example .env.local
# Fill in Supabase URL and anon key
npm run dev
# Open http://localhost:3000/en
```

## Scripts
- `npm run dev` — dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm test` — Vitest

## Database
Migrations in `supabase/migrations/`; seed data in `supabase/seed.sql`.
Apply via Supabase CLI or dashboard SQL editor.
