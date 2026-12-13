# ADR-001: Compute recurring occurrences on the fly

- **Status:** accepted
- **Date:** 2026-12-09

## Context

A `RecurringRule` produces occurrences (rent, salary, subscription) that safe-to-spend, projection, alerts and the dashboard must see (`REC-03`). A single occurrence can be edited or skipped without changing its rule (`REC-04`).

Two options were considered:

| Option | In favor | Against |
|---|---|---|
| Materialize them as `planned` rows in `transactions` | Editing one occurrence is a normal update; every calculation reads one table | Needs a generation window, duplicate protection and resynchronization when a rule changes |
| Compute them from the rules when needed | Nothing to keep in sync; no generation job | Edits and skips need their own storage; every calculation combines stored and computed items |

## Decision

Occurrences are **computed on the fly**. Unchanged occurrences are not stored.

- A pure function in `apps/api/src/domain` expands the rules into the occurrences of a requested date range.
- An occurrence is identified by its rule and its originally scheduled date.
- Edits and skips are stored as exceptions to that identity.
- A posted occurrence is stored as a `Transaction` with `recurringRuleId`.
- Manually entered planned transactions are stored as before.

## Consequences

- Changing or ending a rule takes effect immediately, with no rows to rewrite.
- Safe-to-spend, projection and alerts take stored planned transactions **plus** computed occurrences.
- The data model needs storage for exceptions, which does not exist yet.
- A posted or edited occurrence must keep its originally scheduled date, even when its own date changes. Otherwise the computed occurrence appears next to the stored one and is counted twice.
- Occurrences have no row id, so the API must address them by rule and scheduled date.
- Deleting a rule removes its computed occurrences and keeps posted transactions.

## Open points

To decide before implementing the recurring slice:

- The schema for exceptions and for the original scheduled date.
- ~~Whether a past occurrence that was never posted or skipped still counts as an expense or income.~~ Decided on 2026-12-13: it does not. Balance, safe-to-spend, alerts and the dashboard take occurrences from today on. Revisit when an occurrence can be marked as posted.
- Whether editing a rule changes past occurrences that were never posted.
- The meaning of `dueDay` for weekly and yearly rules (see [`erd.md`](../erd.md)).
