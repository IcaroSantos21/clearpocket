# Prisma 7 optimization patterns

## Batch writes

Use `createMany`, `updateMany` or `deleteMany` instead of queries in a loop, with `userId` in every `where` and `data`.

## Transactions

Group writes that must succeed together in `db.$transaction`. Keep interactive transactions short; a read-then-write rule may also need a constraint or a stricter isolation level.

## Pagination

Offset pagination is fine for small, bounded lists. For large ones use `cursor` with `skip: 1` and a stable `orderBy` ending in a unique column. Do not change the API contract (spec §10) just to switch.

## Aggregation and selection

Use `aggregate`, `groupBy` and `count` instead of loading rows to add them up, and `select` to fetch only what the response needs.

## Raw SQL

Only when the query builder cannot express it, only with the tagged `$queryRaw` (never `$queryRawUnsafe` with input), and always filtered by `user_id`. Table and column names are `snake_case`.

## Not available here

`$use` middleware was removed from Prisma (use client extensions), and pool settings belong to the `pg` adapter, not to URL parameters.

## Measuring

Confirm a suspected problem with `EXPLAIN (ANALYZE, BUFFERS)` on the local database with realistic data before adding complexity.
