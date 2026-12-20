# Database model (ERD)

Source of truth: [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma). This page explains the model and the decisions behind it.

## Diagram

```mermaid
erDiagram
    User ||--o{ Session : "logs in with"
    User |o--o{ Category : "owns (custom only)"
    User ||--o{ Transaction : has
    User ||--o{ Budget : sets
    User ||--o{ RecurringRule : defines
    User ||--o{ RecurrenceException : has
    RecurringRule ||--o{ RecurrenceException : adjusted-by
    Category ||--o{ Transaction : classifies
    Category ||--o{ Budget : limits
    Category ||--o{ RecurringRule : classifies
    RecurringRule |o--o{ Transaction : generates

    User {
        uuid id PK
        string email UK
        string password_hash
        string locale
        char3 currency
        int opening_balance_cents
        timestamptz created_at
        timestamptz updated_at
    }

    Session {
        char64 id PK "SHA-256 of the cookie token"
        uuid user_id FK
        string csrf_token
        timestamptz expires_at
        timestamptz created_at
    }

    Category {
        uuid id PK
        uuid user_id FK "null for system categories"
        string key UK "system categories only"
        string name "custom categories only"
        timestamptz archived_at
        timestamptz created_at
    }

    Transaction {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        uuid recurring_rule_id FK "null for manual entries"
        date original_date "occurrence it was posted from"
        enum type "income or expense"
        enum status "planned or posted"
        int amount_cents
        date date
        string description
        timestamptz created_at
        timestamptz updated_at
    }

    Budget {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        char7 month "YYYY-MM"
        int limit_cents
        timestamptz created_at
        timestamptz updated_at
    }

    RecurringRule {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        enum type "income or expense"
        int amount_cents
        string description
        enum frequency "monthly, weekly or yearly"
        smallint due_day
        date start_date
        date end_date "null while active"
        timestamptz created_at
        timestamptz updated_at
    }

    RecurrenceException {
        uuid id PK
        uuid user_id FK
        uuid recurring_rule_id FK
        date original_date "date the rule scheduled"
        boolean skipped
        int amount_cents "null keeps the rule's"
        date date "null keeps the scheduled date"
        timestamptz created_at
        timestamptz updated_at
    }
```

## Conventions

| Topic | Decision |
|---|---|
| Primary keys | UUID v7 (time-ordered, so inserts stay index-friendly) |
| Money | `Int` in cents (`amount_cents`, `limit_cents`, `opening_balance_cents`). Max 2,147,483,647 cents (about R$ 21 million), enforced by `MAX_AMOUNT_CENTS` in `packages/shared` |
| Calendar dates | `DATE` columns (`date`, `start_date`, `end_date`). The API sends and receives `YYYY-MM-DD` strings, never timestamps |
| Audit timestamps | `TIMESTAMPTZ(3)` (`created_at`, `updated_at`) |
| Budget month | `CHAR(7)` as `YYYY-MM`, validated by the API |
| Naming | Tables are plural `snake_case` (`recurring_rules`), columns are `snake_case`; Prisma models stay `PascalCase` through `@@map` and `@map` |
| Enum values | Lowercase, identical to the values used by the API |
| Locale and currency | Plain strings validated by the API (`en` or `pt-BR`, ISO 4217 code), so adding a language needs no migration |

## Categories: system and custom

One table holds both kinds:

| | `user_id` | `key` | `name` |
|---|---|---|---|
| System category | `NULL` | set (for example `FOOD`), translated by the frontend | `NULL` |
| Custom category | set | `NULL` | set, shown as typed |

- `key` is unique, so there is one row per system category.
- `(user_id, name)` is unique, so a user cannot create two custom categories with the same name. PostgreSQL treats `NULL` values as distinct, so system rows do not interfere.
- Categories are archived (`archived_at`), never deleted while they have transactions.

## Delete behavior

| Relation | On delete | Why |
|---|---|---|
| User → everything | Cascade | Deleting an account removes all of its data (LGPD) |
| Category → Transaction | Restrict | A category with transactions cannot be deleted, only archived |
| Category → RecurringRule | Restrict | Same reason |
| Category → Budget | Cascade | A budget has no meaning without its category |
| RecurringRule → RecurrenceException | Cascade | An exception has no meaning without its rule |
| RecurringRule → Transaction | Set null | Deleting a rule keeps the past transactions it generated |

## Indexes

| Table | Index | Serves |
|---|---|---|
| `transactions` | `(user_id, date)` | Listing and filtering by period, monthly totals |
| `transactions` | `(user_id, status, date)` | Balance (posted only) and forecast (planned only) |
| `transactions` | `(category_id)` | Budget consumption per category, foreign key lookups |
| `transactions` | unique `(recurring_rule_id, original_date)` | Occurrences of a rule; one posting per occurrence |
| `budgets` | unique `(user_id, category_id, month)` | One limit per category per month |
| `recurring_rules` | `(user_id)`, `(category_id)` | Listing and foreign key lookups |
| `recurrence_exceptions` | unique `(recurring_rule_id, original_date)`, `(user_id)` | One exception per occurrence; period lookups |
| `categories` | unique `(key)`, unique `(user_id, name)` | See above |
| `users` | unique `(email)` | Login |

PostgreSQL does not create indexes for foreign keys automatically, so the ones that are queried are declared explicitly.

## Constraints Prisma cannot express

These go into a hand-written SQL step of the first migration that creates each table:

```sql
-- users: emails are stored in lowercase, so the unique index ignores case
ALTER TABLE users ADD CONSTRAINT users_email_lowercase_check CHECK (email = lower(email));

-- categories: either a system category or a custom one, never both
ALTER TABLE categories ADD CONSTRAINT categories_kind_check CHECK (
  (key IS NOT NULL AND name IS NULL AND user_id IS NULL)
  OR (key IS NULL AND name IS NOT NULL AND user_id IS NOT NULL)
);

ALTER TABLE transactions    ADD CONSTRAINT transactions_amount_check    CHECK (amount_cents > 0);
ALTER TABLE budgets         ADD CONSTRAINT budgets_limit_check          CHECK (limit_cents > 0);
ALTER TABLE budgets         ADD CONSTRAINT budgets_month_check          CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$');
ALTER TABLE recurring_rules ADD CONSTRAINT recurring_rules_amount_check CHECK (amount_cents > 0);
ALTER TABLE recurring_rules ADD CONSTRAINT recurring_rules_due_day_check CHECK (due_day BETWEEN 1 AND 31);
ALTER TABLE recurrence_exceptions ADD CONSTRAINT recurrence_exceptions_amount_check CHECK (amount_cents IS NULL OR amount_cents > 0);
```

The API validates the same rules with zod. The database constraints are the last line of defense if a bug lets bad data through.

## Recurrence (ADR-001)

Occurrences are [computed on the fly](adr/001-recurring-occurrences.md), not stored.

- **Exceptions** (`REC-04`) are stored in `recurrence_exceptions`, keyed by rule and originally scheduled date. An exception for a date the rule no longer schedules (after a due day change, for example) stays but is ignored.
- **Posted occurrences** are transactions with `recurring_rule_id` and `original_date`. The computed occurrence with that identity is left out, so it is not counted twice. Deleting the transaction brings it back.
- **Meaning of `due_day`** depends on `frequency` (decided): day of the month for monthly and yearly rules (31 and 29 fall on the last day of shorter months), weekday for weekly rules, 1 (Monday) to 7 (Sunday). A yearly rule falls in the month of `start_date`. The API validates the weekday range; the database only checks 1 to 31.
