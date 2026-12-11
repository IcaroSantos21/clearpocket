# ClearPocket

Personal finance app (safe-to-spend, insights, balance projection). pnpm monorepo, modular monolith, PostgreSQL. Roadmap phase 0 (foundation) is in progress: most API modules and pages are placeholders.

Spec: `docs/CLEARPOCKET.md` (business rules §8, API §10, security §13, testing §14, design §15). Data model: `docs/erd.md`. Read the relevant section before implementing a feature. `README.md` still says there is no code; trust the repository.

## Layout

- `apps/api`: Express 5 + zod + pino, Prisma 7. `src/modules/<name>/` per feature, `src/domain/` for business rules.
- `apps/web`: React 19 + Vite, React Router, TanStack Query, CSS Modules, react-i18next.
- `packages/shared` (`@clearpocket/shared`): zod schemas, constants, error codes. Consumed as TypeScript source.
- `scripts/`: repository checks, run directly by `node` (erasable TypeScript syntax only).

The spec lists libraries not installed yet (Recharts, Playwright). Add them only when the task needs them.

## Commands (from the repo root)

- `pnpm dev`: API on :3000 and web on :5173 (`/api` is proxied). `pnpm db:up` starts PostgreSQL (dev :5432, test :5433).
- `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`
- `pnpm i18n:check`, `pnpm contrast:check`, `pnpm db:validate`
- `pnpm test` runs Vitest in `apps/api` (needs the test database, `pnpm db:up`) and `apps/web` (jsdom and Testing Library). `shared` still only echoes: never report it as tested.
- `pnpm --filter @clearpocket/api db:migrate` applies pending migrations; `db:generate` rebuilds the Prisma client (also runs on install).
- `/ci-check` runs what CI runs.

## Invariants

- Money is an integer in cents (`amountCents`), never floating point. Stored amounts are positive; the sign comes from `type`.
- Calendar dates are `YYYY-MM-DD` with no timezone. Timestamps are for audit columns only.
- The API returns codes and params, never translated text.
- Every query on user data filters by `userId`.
- Business logic is pure functions in `apps/api/src/domain` (no database, no Express), written test-first.
- Use the glossary terms (§7) in code, API, database and UI keys.
- Code, comments, docs and commits are in English. Portuguese appears only in `pt-BR.json` and `docs/CLEARPOCKET.pt-BR.md`; keep that file in step with spec changes.

## Decisions

ADRs are in `docs/adr/`: recurring occurrences are computed on the fly (001), the API uses Express (002), sessions are server-side with a CSRF token header (003). Check their open points before implementing the related slice.

## Git

- One issue, one branch, one PR. Branch `<type>/<issue>-<description>`; `main` is protected and PRs are squash-merged.
- `:emoji: type(scope): description`, imperative and lowercase. Types and scopes are in `CONTRIBUTING.md`. PR titles follow the same pattern.
- PR body follows `.github/pull_request_template.md`.

## Secrets

Do not read or print `.env`; `.env.example` documents every variable. A new variable goes in `.env.example`, and API variables also in `apps/api/src/config/env.ts`.
