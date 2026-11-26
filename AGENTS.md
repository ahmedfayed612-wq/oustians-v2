<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Oustians V2 — Agent Guidelines

## Mission
Build Phase 1 of Oustians, a private university social platform for Obour University (OUST), Egypt.
Working functionality > security > premium UI/UX > maintainability > testing > performance.

## Stack
Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS v4, shadcn/ui, Radix UI,
Lucide React, framer-motion, Supabase (Auth/PostgreSQL/Storage), next-intl, Zod, Vitest,
Playwright, pgTAP, Storybook.

## Key rules
- Build actual working software, not proposals or mockups.
- Work in short vertical slices; each slice = working functionality.
- Update docs/PHASE1_PROGRESS.md after every completed slice.
- Never place Supabase service-role key in browser code.
- Users cannot modify their own status/account-type/badges.
- Do not implement future-phase features (feed, posts, messaging, etc.).
- Short, meaningful git commits. Never push/deploy production without authorization.

## Commands
- `npm run dev` — dev server
- `npm run build` — production build
- `npm run lint` — ESLint
- `npm run typecheck` — tsc --noEmit (add script)
- `npm test` — Vitest

