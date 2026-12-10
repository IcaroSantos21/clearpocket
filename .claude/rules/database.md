---
paths:
  - "apps/api/prisma/**"
  - "apps/api/prisma.config.ts"
  - "docs/erd.md"
---

# Database

- `schema.prisma` is the source of truth. Update `docs/erd.md` in the same change.
- Follow the existing mapping: PascalCase models, `snake_case` tables and columns (`@map`, `@@map`), UUID v7 ids, `@db.Date` for calendar dates, `@db.Timestamptz(3)` for audit columns.
- The CHECK constraints listed in `docs/erd.md` must be added by hand to the SQL of the migration that creates each table.
- There are no migrations and no generated client yet. The client output is `src/generated/prisma`, which is not yet excluded from git, ESLint or Prettier: exclude it when first generating.
- After editing: `pnpm --filter @clearpocket/api db:format`, then `pnpm db:validate`.
- Never edit a migration that is already on `main`; add a new one.
