<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Project Structure & Module Organization

- `app/`: Next.js App Router pages/layouts (protected routes live under `app/(protected)/`).
- `proxy.ts`: Next.js **Proxy** (replaces the old root `middleware.ts` in this stack); auth/authorization gate. Expects `x-forwarded-access-token` (Traefik/oauth2-proxy), verifies Keycloak (or dev bypass), and applies `lib/auth.ts` (`staff` role or `ALLOWED_EMAILS`). It then registers the user in the local SQLite DB on first login and redirects users that are not approved yet (`lib/approval.ts`, admins always count as approved) to `/pending`; `requireProfile` enforces the same rule for server actions. Matcher covers essentially all routes except `/`, `/sign-out`, legal pages, `/access-denied`, `/favicon.ico`, and `/_next/static/` (page exceptions match whole path segments; `/_next/image` stays protected) — see `config.matcher` in that file.
- `actions/`: Server actions for data mutations/queries (Supabase + app logic).
- `components/`: Shared React components; `components/ui/` contains shadcn/ui primitives.
- `lib/`: Shared utilities (Supabase client in `lib/supabase.ts`, SQLite helpers in `lib/db/`).
- `public/`: Static assets.
- `supabase/`: Database schemas/migrations and bucket docs (`supabase/schema_v*.sql`, `supabase/migration_*.sql`, `supabase/buckets.md`).
- `docs/`: Deployment notes and project plans/specs.

## Build, Test, and Development Commands

```sh
npm install        # install dependencies
npm run dev        # start Next.js dev server on :3000
npm run lint       # ESLint (Next.js rules)
npm run check:format # check Prettier formatting
npm run format     # apply Prettier formatting
npm run build      # production build
npm run start      # run the built app
npx tsc --noEmit   # compile TypeScript files
npm test           # run Vitest tests once
```

`next.config.mjs` uses `output: 'standalone'` for Docker deployment and allows Supabase Storage images from the configured Supabase URL. Deployment via Docker is documented in `docs/deployment/deployment.md`.

## Working on features

Work in small, meaningful, atomic steps. Each step must address exactly one concern (no mixed commits, no “incidental” refactors/formatting without purpose).

For each step:

1. List the files changed.
2. Propose a clear, compact commit message (imperative mood, precisely describing the change).
3. Provide a brief summary: what/why.
4. Tests: Evaluate the risk and choose the most meaningful verification.
   - Add or update automated tests when they can reliably verify observable behavior, a business rule, a security boundary, data integrity, or the concrete regression.
   - Prefer the lowest test level that can verify the relevant behavior with sufficient fidelity, without coupling the test to implementation details
   - Do not add tests that merely assert internal component structure, DOM hierarchy, framework wiring, or implementation-specific layout details. Test placement or layout only when it represents observable user behavior, accessibility, or a required invariant
   - For bug fixes, add a regression test when the original failure can be reproduced meaningfully and deterministically in the existing test setup.
   - If the existing test setup cannot reproduce the failure meaningfully, use the most relevant available verification, such as a browser test, integration check, build check, or documented manual reproduction. Briefly state why no automated regression test was added.
   - Pure refactors do not inherently require new tests. Existing tests must pass, and additional characterization tests may be added when needed to preserve behavior during a risky refactor.
   - Introduce new test infrastructure only when its long-term value is proportional to the risk being covered; do this as a separate setup-only step.
5. After each step, run `npm run lint`, `npm run check:format`, `npx tsc --noEmit`, and `npm test`.

Hard rule: If `npm run lint`, `npm run check:format`, `npx tsc --noEmit`, or `npm test` FAIL, do not commit and do not proceed to the next step until they pass.

IMPORTANT: Stop after each step and wait for my “OK” before committing or moving on to the next step. Make any assumptions/uncertainties explicit and ask me to clarify when needed.

## Configuration, Secrets, and Data

- Never commit `.env*.local` or `*.db` (both are gitignored).
- Keep `env.example` in sync when adding or changing required environment variables. Local development can use `DEV_AUTH_BYPASS=true`; real auth uses `KEYCLOAK_ISSUER`, `KEYCLOAK_AUDIENCE`, oauth2-proxy, and optional `ALLOWED_EMAILS`.
- Database changes should be reflected in the newest `supabase/schema_v*.sql` file and, when applicable, a `supabase/migration_*.sql` file. Apply SQL through the Supabase SQL editor (see `README.md`).

## Coding Style & Naming Conventions

- TypeScript + React (Next.js 16); Tailwind styles live in `app/globals.css`.
- Formatting follows `.prettierrc` (2-space indent, single quotes, semicolons).
- Naming: `PascalCase.tsx` for components (e.g., `components/RallyeForm.tsx`); `kebab-case` for utilities and shadcn files (e.g., `lib/user-context.ts`, `components/ui/datetime-picker.tsx`). Keep folder conventions consistent.
- Prefer path aliases like `@/components` and `@/lib/utils`.
- Code comments always in English

## Testing Guidelines

Automated tests use Vitest + React Testing Library with jsdom and `vitest.setup.ts`. Run `npm test`. Test files follow `*.test.ts` / `*.test.tsx` alongside the code or at the repo root for cross-cutting entry points (e.g., `proxy.test.ts`).

## Commit & Pull Request Guidelines

- Commits are typically short, imperative summaries (English or German) and often reference issues (e.g., `Fix #17`). Keep the subject concise (≈72 chars) and include `#<issue>` when relevant.
- PRs should explain what/why, include screenshots for UI changes, and call out schema/env changes (update the newest `supabase/schema_v*.sql` and `env.example` when applicable).

## Agent skills

### Issue tracker

Issues and specs are tracked as local Markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository with `CONTEXT.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
