# ClearPocket

> Personal finance app that turns raw income and expense records into a practical financial plan, with contextual alerts and transparent projections.

**Status:** Planning (pre-code) · **Language of the project:** English (code, docs, API, commits) · **UI languages:** English and Portuguese (pt-BR)

---

## Table of contents

1. [Vision and context](#1-vision-and-context)
2. [Problem](#2-problem)
3. [Target audience](#3-target-audience)
4. [Core features](#4-core-features)
5. [MVP scope](#5-mvp-scope)
6. [Requirements](#6-requirements)
7. [Domain glossary](#7-domain-glossary)
8. [Business rules](#8-business-rules)
9. [Data model (draft)](#9-data-model-draft)
10. [API design (draft)](#10-api-design-draft)
11. [Internationalization](#11-internationalization)
12. [Architecture and stack](#12-architecture-and-stack)
13. [Security](#13-security)
14. [Testing strategy](#14-testing-strategy)
15. [Design system](#15-design-system)
16. [Roadmap](#16-roadmap)
17. [Open decisions and ADRs](#17-open-decisions-and-adrs)
18. [Success metrics](#18-success-metrics)
19. [Pre-code checklist](#19-pre-code-checklist)

---

## 1. Vision and context

Most finance apps stop at *recording* transactions. ClearPocket goes one step further: it helps people **decide** using that data.

**Differentiator:** turn records into a practical plan, with contextual alerts and projections that always show their assumptions.

**Why this project:**

- The problem is easy to investigate with real users.
- It allows a backend with meaningful business rules.
- It can grow into a commercial product without depending on bank integrations or AI at the start.

**Product principles**

1. **Transparent:** every number shows how it was calculated and which assumptions it used.
2. **Honest:** projections are estimates, never promises. Unregistered bills are not guessed.
3. **Simple:** works with manually entered data, no complicated controls.
4. **Actionable:** every insight points to something the user can do.

---

## 2. Problem

Many people know how much they earn but cannot answer:

- How much can I spend until I get paid again?
- How much of my income is already committed to bills?
- Why am I spending more than last month?
- Can I buy something without compromising future bills?
- If I keep spending like this, what will my balance be next month?

The opportunity is the **gap between logging expenses and making better decisions** with that data.

---

## 3. Target audience

**Initial segment:** young adults starting to manage their own money (students, interns, early-career professionals) with limited monthly income and recurring expenses.

**Main pain:** keeping bills on time, avoiding end-of-month surprises and building a reserve without complicated tools.

**Implications for the product:** short onboarding, mobile-friendly web UI, plain language, no financial jargon.

---

## 4. Core features

Three features that work together.

### A. How much can I spend? (safe-to-spend)

Estimates the money available for variable spending, considering the current balance, planned income and planned expenses.

> Example: R$ 1,200 available, R$ 750 already reserved for bills. The dashboard shows R$ 450 left before other commitments.

### B. Why is my money running out? (insights)

Compares categories and periods, finds relevant increases and explains which transactions caused the difference.

> Example: food spending increased R$ 180 compared with last month, based on registered transactions.

### C. Balance forecast (projection)

Shows a daily or monthly projection using planned income and expenses, flagging dates when the balance may go below zero.

The forecast **must show its assumptions**. It does not guarantee the real future balance and does not include bills the user did not register.

---

## 5. MVP scope

Small enough to finish, test and publish. Complete enough for a real person to use.

| # | Feature | Description |
|---|---|---|
| 1 | Authentication and profile | Sign up, log in, log out, per-user data isolation |
| 2 | Income and expenses | Create, edit, list and delete transactions |
| 3 | Categories and budgets | Monthly limits per category and consumption tracking |
| 4 | Recurring items | Future income and expenses with due dates |
| 5 | Financial dashboard | Registered balance, income, expenses, commitments, monthly charts |
| 6 | Financial projection | Estimated balance evolution from future transactions |
| 7 | Tests and deployment | Automated tests, production environment, documentation |

### Out of scope for the MVP

- Automatic bank integration (Open Finance)
- Automatic import of bank transactions
- Generative AI financial advice
- Investment management and asset recommendations
- Native mobile app
- Shared family finances
- Multiple accounts per user (a single implicit account in the MVP)

These increase technical, security or regulatory complexity. The MVP must work perfectly with manual input.

---

## 6. Requirements

### 6.1 Functional requirements

**Authentication and profile (AUTH)**

- `AUTH-01` The user can sign up with email and password.
- `AUTH-02` The user can log in and log out.
- `AUTH-03` Each user can only access their own data.
- `AUTH-04` The user can set `locale` (`en` / `pt-BR`), `currency` and opening balance.

**Transactions (TRX)**

- `TRX-01` Create a transaction (type, amount, date, category, description, status).
- `TRX-02` Edit and delete a transaction.
- `TRX-03` List transactions with filters (period, category, type, status) and pagination.
- `TRX-04` A transaction is either `planned` or `posted`.

**Categories and budgets (CAT / BUD)**

- `CAT-01` System categories are available by default (translatable keys).
- `CAT-02` The user can create, edit and archive custom categories.
- `BUD-01` Define a monthly limit per category.
- `BUD-02` Show consumption vs limit (spent, remaining, percentage).

**Recurring items (REC)**

- `REC-01` Create recurring rules (income or expense) with frequency and due day.
- `REC-02` Edit or end a rule.
- `REC-03` The system generates planned occurrences from the rules (computed on the fly, see ADR-001).
- `REC-04` Edit or skip a single occurrence without changing the rule.

**Dashboard (DSH)**

- `DSH-01` Show current balance, income and expenses for the month.
- `DSH-02` Show safe-to-spend with its horizon date and explanation.
- `DSH-03` Show upcoming commitments (next due bills).
- `DSH-04` Show monthly charts (income vs expenses, spending by category).
- `DSH-05` Show active alerts.

**Insights and alerts (INS / ALT)**

- `INS-01` Compare categories between two periods and list the biggest relevant changes.
- `ALT-01` Generate alerts by type (see [Business rules](#8-business-rules)).

**Projection (PRJ)**

- `PRJ-01` Compute daily projected balance for a chosen window.
- `PRJ-02` Flag the first date the balance goes below zero.
- `PRJ-03` Always list the assumptions used.

**Internationalization (I18N)**

- `I18N-01` The UI can be switched between English and Portuguese at any time.
- `I18N-02` Money, dates and numbers follow the selected locale.
- `I18N-03` The choice is persisted in the user profile.

### 6.2 Non-functional requirements

- **Correctness:** money is stored as integer cents. No floating point.
- **Security:** hashed passwords, httpOnly cookies, input validation, rate limiting on auth.
- **Performance:** dashboard responds in under 500 ms for a typical user (a few thousand transactions).
- **Accessibility:** WCAG AA contrast, full keyboard navigation, semantic HTML.
- **Responsiveness:** works well from 360 px wide screens up.
- **Maintainability:** modular code, typed end to end, shared schemas.
- **Testability:** business rules live in pure functions with unit tests.
- **Observability:** structured logs and a health-check endpoint.
- **Privacy:** minimal data collected, ability to export and delete the account (LGPD-aware).

---

## 7. Domain glossary

Use these exact terms in code, API, database and UI keys.

| Term | Definition |
|---|---|
| **Transaction** | A money movement, `income` or `expense`, with status `planned` or `posted` |
| **Posted** | Already happened; counts toward the current balance |
| **Planned** | Expected in the future; counts toward forecasts only |
| **RecurringRule** | Rule that generates planned transactions (rent, salary, subscription) |
| **Occurrence** | A planned transaction generated from a RecurringRule |
| **Category** | Classification of a transaction; system (translatable key) or user-created |
| **Budget** | Monthly spending limit for a category |
| **Balance** | Opening balance + posted income − posted expenses |
| **Horizon date** | The date up to which safe-to-spend is calculated |
| **Safe-to-spend** | Money free for variable spending until the horizon date |
| **Projection** | Estimated day-by-day balance with explicit assumptions |
| **Insight** | A generated explanation of a relevant change in spending |
| **Alert** | A contextual notification (`type` + `params`), never translated text |

---

## 8. Business rules

Write rules in text with numeric examples first, then turn each example into a test.

### 8.1 Safe-to-spend

```
safeToSpend = balance + incomeUntilHorizon - expensesUntilHorizon
```

- `balance`: current balance (today)
- `incomeUntilHorizon`: planned income dated before the horizon date
- `expensesUntilHorizon`: planned expenses dated up to the horizon date
- `horizonDate`: where the calculation ends

Planned items are the stored `planned` transactions, overdue ones included, and the occurrences of recurring rules dated from today on. A past occurrence is not counted, and one already marked as posted is no longer planned (see [ADR-001](adr/001-recurring-occurrences.md)). The next registered income is the first one dated after today.

**Horizon date**

- If there is a next registered income, the horizon is the day **before** it.
- If there is none, the horizon is the **last day of the next month**.
- The UI must state which case applies: *"Calculated until 12/31 because there is no registered income after that."*

**Cases (these become the first tests)**

| Case | balance | income until horizon | expenses until horizon | result |
|---|---|---|---|---|
| A. Next income registered (pay day on 30th, today is 10th) | 900 | 0 | 600 | **300** |
| B. No income registered | 2,200 | 0 | 2,000 (1,000 this month + 1,000 next month) | **200** |
| C. Expenses exceed balance | 500 | 0 | 900 | **−400** |

**Rules**

- A negative result is **shown as negative** (−400), with the message *"You are R$ 400 short to cover your bills until DATE"*.
- Version 2 (not in MVP): subtract the remaining budget of each category from safe-to-spend.

### 8.2 Projection

- Daily series from today to the end of the chosen window, starting from the current balance.
- Each day applies the planned transactions dated that day.
- Return `firstNegativeDate` (or `null`).
- Return an `assumptions` list: which rules were included, window used, and the note that unregistered bills are not included.
- Due day 31 in shorter months: use the **last day of the month**.
- Weekend due dates: keep the registered date (no automatic shift) in the MVP.

### 8.3 Insights ("why am I spending more?")

- Compare the same category between the current period and the previous one.
- The previous period of one that starts on the 1st and stays inside a month is the same days of the month before (a whole month against the whole month). Any other one is compared with as many days just before it.
- Spending in a category with nothing before, above R$ 50, is relevant and reported as new, with no percentage.
- An increase is *relevant* when it is **greater than 15% and greater than R$ 50** (thresholds are constants, easy to tune).
- Return the top contributing transactions for each relevant category.

### 8.4 Alerts

| Type | Trigger |
|---|---|
| `BALANCE_BELOW_ZERO` | Projection goes negative within the window |
| `BUDGET_NEAR_LIMIT` | A category reaches 80% of its monthly limit |
| `BUDGET_EXCEEDED` | A category passes 100% of its limit |
| `BILL_DUE_SOON` | A planned expense is due within 3 days |
| `NO_UPCOMING_INCOME` | No planned income registered for the next month |

Alerts are returned as `{ type, severity, params }`. The frontend translates them.

### 8.5 Other rules

- Money: integer cents (`amountCents`), always positive; the sign comes from `type`.
- Dates: pure calendar dates (`YYYY-MM-DD`) with no timezone. Timezones only for audit timestamps.
- Currency and language are separate settings. The MVP supports BRL but stores `currency` from day one.
- Deleting a category with transactions is not allowed; archive it instead.

---

## 9. Data model (draft)

```
User
  id, email, passwordHash, locale, currency,
  openingBalanceCents, createdAt, updatedAt

Category
  id, userId (nullable for system), key (nullable), name (nullable),
  archivedAt, createdAt

Transaction
  id, userId, categoryId, type (income | expense),
  amountCents, date, description,
  status (planned | posted),
  recurringRuleId (nullable), createdAt, updatedAt

Budget
  id, userId, categoryId, month (YYYY-MM), limitCents
  unique (userId, categoryId, month)

RecurringRule
  id, userId, categoryId, type, amountCents, description,
  frequency (monthly | weekly | yearly), dueDay, startDate, endDate (nullable)
```

**Notes**

- Index `Transaction` on `(userId, date)` and `(userId, status, date)`.
- Every query filters by `userId` (isolation).
- System categories have `key` (e.g. `FOOD`) and no `name`; user categories have `name` and no `key`.
- Occurrences are computed on the fly, not materialized (see [ADR-001](adr/001-recurring-occurrences.md)).

---

## 10. API design (draft)

REST, JSON, prefix `/api/v1`. The full contract will be written in OpenAPI.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Profile | `PATCH /me` (locale, currency, opening balance) |
| Transactions | `GET/POST /transactions`, `GET/PATCH/DELETE /transactions/:id` |
| Categories | `GET/POST /categories`, `PATCH /categories/:id` |
| Budgets | `GET /budgets?month=`, `PUT /budgets/:categoryId/:month` |
| Recurring | `GET/POST /recurring-rules`, `PATCH/DELETE /recurring-rules/:id`, `POST /recurring-rules/:id/occurrences/:originalDate/post` |
| Dashboard | `GET /dashboard/summary`, `GET /dashboard/safe-to-spend` |
| Insights | `GET /insights?from=&to=` |
| Projection | `GET /projection?days=` |
| Alerts | `GET /alerts` |

**Conventions**

- The API **never returns translated text**, only codes and parameters.
- Error format:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "field": "amountCents", "code": "MUST_BE_POSITIVE" }]
  }
}
```

- `message` is for developers; the frontend translates by `code`.
- Pagination: `?page=&pageSize=`. Dates in `YYYY-MM-DD`. Amounts in cents.
- Validation with zod, schemas shared through `packages/shared`.

---

## 11. Internationalization

- **Languages:** `en` (default) and `pt-BR`.
- **Library:** `react-i18next`, with `en.json` and `pt-BR.json`.
- **Key convention:** `feature.element.property`, e.g. `dashboard.safeToSpend.title`.
- **Formatting:** `Intl.NumberFormat` (currency) and `Intl.DateTimeFormat` (dates). Never format by hand.
- **Backend:** returns codes and params only (alerts, errors, insights).
- **Categories:** system categories store a key (`FOOD`) translated in the frontend; custom ones keep the user's text.
- **Preference:** `locale` in the user profile, detected from the browser on first access, switchable from a header toggle.
- **Plurals:** use i18next plural rules, never string concatenation.
- **CI check:** a script that fails if `en.json` and `pt-BR.json` have different keys.

---

## 12. Architecture and stack

**Modular monolith:** separate frontend and backend, one API, one database. No microservices.

| Layer | Choice |
|---|---|
| Frontend | React + TypeScript (Vite) |
| UI state / data | TanStack Query (server state) |
| Routing | React Router |
| Forms and validation | React Hook Form + zod |
| Charts | Recharts |
| i18n | react-i18next |
| Backend | Node.js + TypeScript (NestJS suggested; Express is an alternative) |
| ORM | Prisma |
| Database | PostgreSQL |
| Tests | Vitest (unit/integration), Playwright (a few E2E flows) |
| Environment | Docker Compose for local dev |
| CI | GitHub Actions (lint, typecheck, test, build) |

**Backend modules:** `auth`, `users`, `transactions`, `categories`, `budgets`, `recurring`, `dashboard`, `insights`, `alerts`, `projection`.

**Design rule:** business logic (safe-to-spend, projection, insights) lives in **pure functions** in a `domain` layer with no database access. Services fetch the data and call those functions. This makes the rules trivial to test.

**Monorepo (pnpm workspaces)**

```
clearpocket/
├─ apps/
│  ├─ api/            # Node + TS backend
│  └─ web/            # React + TS frontend
├─ packages/
│  └─ shared/         # zod schemas, shared types, constants
├─ docs/
│  ├─ adr/            # architecture decision records
│  ├─ openapi.yaml
│  └─ i18n-guide.md
├─ docker-compose.yml
├─ CLEARPOCKET.md     # this document
└─ README.md
```

---

## 13. Security

- Passwords hashed with argon2 (or bcrypt).
- Server-side session identified by an **httpOnly, Secure, SameSite** cookie, plus a CSRF token header (see [ADR-003](adr/003-session-strategy.md)).
- Authorization on every route, and every query scoped by `userId`.
- Input validation on all endpoints (zod).
- Rate limiting on login and registration.
- Security headers (helmet) and restrictive CORS.
- No sensitive data in logs.
- Secrets only in environment variables, never committed.
- Account deletion and data export (LGPD).

---

## 14. Testing strategy

- **Unit:** all domain functions (safe-to-spend, projection, insights, alerts, recurrence generation). Write the test first (TDD) from the numeric cases in [section 8](#8-business-rules).
- **Integration:** API routes against a test PostgreSQL (via Docker), covering auth, isolation between users and each CRUD.
- **E2E:** 2 to 3 critical flows (sign up → add transaction → see dashboard; switch language).
- **Edge cases to cover:** day 31 in short months, leap year, month boundaries, no income registered, negative balance, empty account, a deleted rule with existing occurrences.
- **Coverage goal:** high on `domain`, pragmatic elsewhere.
- **CI:** all of the above run on every pull request.

---

## 15. Design system

### 15.1 Palette

The app is dark everywhere, with the dark version of the logo.

| Role | Hex | Usage |
|---|---|---|
| **Background** | `#24211D` | App panel, over a dark gradient backdrop |
| **Surface** | `#2F2B25` | Cards, panels, dialogs |
| **Accent** | `#FA8112` | Primary buttons, active menu item, highlights, chart main series |
| **Text** | `#FAF3E1` | Body text, headings, icons |

### 15.2 CSS tokens

```css
:root {
  --color-bg: #24211D;
  --color-surface: #2F2B25;         /* cards, panels, dialogs */
  --color-field: #3A352E;           /* inputs */
  --color-text: #FAF3E1;
  --color-text-muted: #C9C0AB;      /* secondary text */
  --color-border: #453F36;          /* decorative dividers only */
  --color-border-strong: #9A8F77;   /* borders of form controls */

  --color-accent: #FA8112;
  --color-accent-hover: #FF9A33;
  --color-on-accent: #222222;       /* text on top of accent */
  --color-accent-text: #FF9A33;     /* orange used as text or links */

  --color-positive: #8FD6A8;        /* income, positive balance */
  --color-negative: #FFB4AB;        /* expenses, negative balance, errors */
}
```

### 15.3 Accessibility notes (important)

- Text pairs must reach WCAG AA; `pnpm contrast:check` verifies them.
- On orange fills, use **dark text** (`#222222`), not white or cream.
- Never rely on color alone for meaning: pair positive/negative with a sign (+/−) and an icon or label.
- Keep a visible focus ring (2 px outline in the text color, with an offset).

### 15.4 Visual direction

- Warm, calm, friendly: finance without the intimidating corporate look.
- A rounded app panel with a sidebar (logo, account, menu) and content in a grid of rounded cards (20 px), with borders over shadows inside it.
- Typography: one readable sans-serif (e.g. Inter or DM Sans), tabular numbers for money (`font-variant-numeric: tabular-nums`).
- Large, prominent safe-to-spend number on the dashboard as the main focus.
- Negative values in `--color-negative` with an explicit minus sign.

### 15.5 Key components

Button (primary, secondary, ghost) · Card · Input / Select / DatePicker / MoneyInput · Badge (status) · Progress bar (budgets) · Alert banner · Chart wrapper · Empty state · Language switcher · Navigation (sidebar on desktop, bottom bar on mobile).

### 15.6 Screens (MVP)

1. Login / Sign up
2. Dashboard (safe-to-spend, summary, upcoming bills, charts, alerts)
3. Transactions (list, filters, create/edit modal)
4. Categories (system list; create, rename, archive and restore your own)
5. Budgets (per category, month selector)
6. Recurring items
7. Projection (chart, first negative date, assumptions)
8. Insights
9. Settings (language, currency, opening balance, account deletion)

---

## 16. Roadmap

Vertical slices, each one delivered end to end (database → API → UI → tests).

| Phase | Slice | Result |
|---|---|---|
| 0 | Foundation | Monorepo, Docker, CI, lint, base docs, i18n skeleton |
| 1 | Auth | Sign up, login, logout, protected routes, language toggle |
| 2 | Transactions | CRUD, filters, categories (system + custom) |
| 3 | Budgets | Limits per category and consumption |
| 4 | Recurring | Rules, occurrences, planned transactions |
| 5 | Dashboard | Balance, safe-to-spend, charts, alerts |
| 6 | Projection and insights | Daily forecast, assumptions, comparisons |
| 7 | Release | E2E tests, deploy, README, demo data, user testing |

**Definition of done (per slice):** tests passing, types clean, both languages translated, accessibility checked, docs updated.

---

## 17. Open decisions and ADRs

Write a short ADR (context, decision, consequences) for each.

| ADR | Decision | Notes |
|---|---|---|
| 001 | Materialize recurring occurrences or compute on the fly | [Compute on the fly](adr/001-recurring-occurrences.md) |
| 002 | NestJS vs Express | [Express](adr/002-api-framework.md) |
| 003 | Session strategy | [Server-side session with CSRF token header](adr/003-session-strategy.md) |
| 004 | Money as integer cents | Already decided |
| 005 | Dates as pure calendar dates | Already decided |
| 006 | Backend returns codes, frontend translates | Already decided |
| 007 | Hosting | Front (static host) + API + managed PostgreSQL; choose a free or low-cost tier |
| 008 | Insight thresholds | Start with 15% and R$ 50, adjust with real data |

---

## 18. Success metrics

For the user research and MVP validation:

- Time to first useful number (sign up → seeing safe-to-spend) under 5 minutes.
- At least 70% of test users say they understood the safe-to-spend number without help.
- Users register at least 10 transactions in the first week.
- Users return at least 3 times in the first 2 weeks.
- Qualitative: "Did the alert or insight change a decision you were about to make?"

---

## 19. Pre-code checklist

- [ ] Check name availability: domain, GitHub, npm, INPI trademark search
- [ ] One-page product brief
- [ ] User stories with acceptance criteria for the 7 MVP requirements
- [ ] ERD finalized
- [x] OpenAPI contract for the first slices
- [x] ADRs 001, 002 and 003 written
- [ ] i18n guide with key conventions
- [ ] Design tokens defined in code
- [ ] Repository created with monorepo structure and CI
- [ ] Test cases from section 8 written as failing tests