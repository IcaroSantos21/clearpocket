# ClearPocket security patterns

Questions to ask of a diff. Searches are starting points, not proof.

## Data isolation

- Does every Prisma call on user data filter by `userId`, including `findUnique`, `update`, `delete`, `count`, `aggregate`, `groupBy` and nested writes?
- Is the owner taken from `res.locals.userId`, never from the body, params or query?
- Is a referenced id (category, recurring rule) checked to belong to the user, or to be a system category?

## Authentication and sessions

- Is each new protected route behind `requireSession(db)` and listed in `protectedRoutes` (`modules/auth/auth-flow.test.ts`)?
- Are cookie attributes, CSRF check, expiry, logout and rate limits still as ADR-003 decided?
- Can a response or message reveal whether an email is registered?

## Input

- Are body, params and query all parsed with zod before use? Are money, dates, pagination and date ranges bounded?
- Can unexpected fields reach Prisma, for example by spreading a raw body into `data`?
- Any `$queryRawUnsafe`, `$executeRawUnsafe` or string-built SQL?

## Exposure

- Can `passwordHash`, a session token, a CSRF token, `set-cookie` or financial details reach a log or a response?
- Do errors go through `AppError` and `errorHandler`, with no stack or Prisma message sent to the client?

## Regressions

- Was validation, a `userId` filter, a test or a security header removed? Check why it was added with `git log -S '<code>' --oneline`.

```bash
git diff <base>...HEAD -- apps/api | grep -nE '^-.*(userId|requireSession|Schema|rateLimit|helmet)'
git diff <base>...HEAD | grep -nE '^\+.*(RawUnsafe|dangerouslySetInnerHTML|process\.env|console\.)'
```
