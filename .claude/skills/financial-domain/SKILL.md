
---
name: financial-domain
description: Apply ClearPocket's documented financial business rules when implementing or reviewing safe-to-spend, balances, projections, recurring transactions, budgets, insights, and alerts. Use for financial-domain logic, calculations, edge cases, and related tests.
---

# ClearPocket Financial Domain

## Purpose

Implement and review ClearPocket financial rules without inventing product behavior. This skill supplements `CLAUDE.md` and `.claude/rules/`; it does not override them.

## Read before changing code

1. Read the relevant sections of `docs/CLEARPOCKET.md`, especially §7 (glossary), §8 (business rules), and §14 (testing strategy).
2. Read `docs/erd.md` when the change involves persisted data or recurring transactions.
3. Read `packages/shared` schemas/constants and the relevant code in `apps/api/src/domain` before proposing a design.
4. Check `CLAUDE.md` and the applicable `.claude/rules/` files.

If the specification does not define the behavior, state what is unspecified and ask for a decision. Do not silently choose a business rule. In particular, ask before depending on ADR-001 (materialized recurring occurrences vs. on-the-fly computation) or any other open architectural decision.

## Non-negotiable invariants

- Represent money as integer cents (`amountCents`); never use floating-point arithmetic for monetary values.
- Transaction and recurring-rule amounts are positive. Direction comes from `type` (`income` or `expense`), not from the sign of the amount.
- Calendar dates use `YYYY-MM-DD` and have no timezone semantics. Use timestamps only for audit fields.
- Keep business logic as pure functions in `apps/api/src/domain`: no database, Express request/response objects, environment reads, logging, or hidden I/O in domain calculations.
- Preserve the documented glossary and API contract. API responses use codes and parameters, not translated UI text.
- Do not modify unrelated behavior or expand the MVP without an explicit requirement.

## Required workflow

1. Identify the exact rule and cite the relevant specification section in your reasoning or summary.
2. Write down numeric examples before implementation. Convert every applicable documented example into a test case.
3. Add or update tests first (RED), implement the smallest correct change (GREEN), then refactor without changing behavior.
4. Include boundary and regression cases, not only the happy path.
5. Run the relevant test command and available checks. The current `test` scripts are placeholders; never report them as a passing test suite. If the required test runner is not configured, report that limitation and propose only the setup needed for the task.
6. Summarize the implemented rule, assumptions, tests actually executed, and any unresolved specification questions.

## Rules to preserve

### Balance and safe-to-spend

- Current `balance` is opening balance + posted income − posted expenses.
- Planned transactions do not affect the current balance; they are used for forecasts.
- `safeToSpend = balance + incomeUntilHorizon - expensesUntilHorizon`.
- Planned income is included when dated before the horizon date; planned expenses are included when dated on or before the horizon date.
- If the next registered income exists, the horizon is the day before it. If no next income is registered, the horizon is the last day of the next month.
- Negative safe-to-spend values remain negative; do not clamp them to zero. The UI must communicate the shortfall and the horizon.
- Do not subtract remaining category budgets from safe-to-spend in the MVP; that is specified for version 2.

Use the numeric examples in `docs/CLEARPOCKET.md` §8.1 as initial test cases: results 300, 200, and -400 in the documented units. In code/tests, ensure values are represented in cents; translate the examples into cent values consistently.

### Projection

- Produce a daily series from today through the end of the selected window, starting at current balance.
- Apply planned transactions on their registered date.
- Return `firstNegativeDate` or `null` and an `assumptions` list describing included rules, the selected window, and the exclusion of unregistered bills.
- For a due day of 31 in a shorter month, use that month's last day.
- Do not shift weekend due dates in the MVP.
- Cover leap years, month boundaries, empty accounts, negative balances, and date-window boundaries.

### Insights

- Compare the same category in the current and previous periods.
- An increase is relevant only when it is both greater than 15% and greater than R$ 50. Reuse the project's shared threshold constants rather than duplicating magic numbers.
- Return the top contributing transactions for each relevant category.
- Do not reinterpret the threshold as inclusive (`>=`) unless the specification changes.

### Alerts and budgets

Preserve the documented triggers:

- `BALANCE_BELOW_ZERO`: projection goes negative within the window.
- `BUDGET_NEAR_LIMIT`: category reaches 80% of its monthly limit.
- `BUDGET_EXCEEDED`: category passes 100% of its limit.
- `BILL_DUE_SOON`: planned expense is due within 3 days.
- `NO_UPCOMING_INCOME`: no planned income is registered for the next month.

Alerts are data (`type`, `severity`, `params`); the frontend translates them. Confirm inclusive/exclusive boundaries against the spec before changing them.

### Recurrence and categories

- Recurring due day 31 resolves to the last day of shorter months; weekends remain unchanged in the MVP.
- Do not decide how occurrences are stored/generated until ADR-001 is resolved.
- A category with transactions cannot be deleted; archive it instead.
- Deleting a recurring rule must preserve transactions already generated from it, consistent with `docs/erd.md`.

## Test checklist

Choose applicable cases for each change:

- zero, positive, and negative result; expenses greater than available balance;
- no upcoming income and income exactly around the horizon boundary;
- transaction dated exactly on the horizon;
- month/year boundary, leap day, day 31 in a short month;
- planned vs. posted transactions;
- threshold just below, exactly at, and just above 15%, R$ 50, 80%, and 100%, where relevant;
- empty input collections and duplicate/repeated execution where recurrence generation is involved;
- maximum supported amount and overflow/range validation defined by shared constants/schema.

Do not add product behavior simply because a test case seems desirable. If a boundary is ambiguous in the specification, surface the ambiguity before encoding a decision.

## Completion criteria

A task is complete only when the implementation follows the written rule, tests cover the relevant numeric and edge cases, available checks have actually run, and unresolved decisions are explicitly reported. Never claim test success based solely on a placeholder script or on tests that were not executed.
