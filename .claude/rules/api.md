---
paths:
  - "apps/api/**"
  - "packages/shared/**"
---

# API and shared package

- Mount routers on the `/api/v1` router in `app.ts`. Name files `<module>.routes.ts`, as in `modules/health`.
- Validate input with zod; schemas the web also needs go in `packages/shared` and are exported from its `index.ts`. Reuse `amountCentsSchema`, `balanceCentsSchema` and `isoDateSchema`.
- Report errors by throwing `AppError`; `errorHandler` builds the response. A new error code goes in `ERROR_CODES` (shared).
- Read configuration from `env` (`config/env.ts`), not `process.env`. Log with `logger` / `req.log`, never `console`, and never log secrets or personal data.
- Thresholds live in shared constants (`ALERT_THRESHOLDS`, `INSIGHT_THRESHOLDS`).
- Every authenticated route checks authorization and scopes by `userId`; auth endpoints are rate limited.
- Protect a route with `requireSession(db)` (it also checks CSRF on writes) and take the owner from `res.locals.userId`. Add it to `protectedRoutes` in `modules/auth/auth-flow.test.ts`; use `createTwoUsers` (`test/users.ts`) to test isolation.
- `@clearpocket/shared` is a devDependency on purpose: `tsdown` inlines it. Other runtime imports belong in `dependencies`.
- Domain tests come from the numeric cases in spec §8. Tests are `*.test.ts` next to the code; database tests take their URL from `test/database-url.ts`.
