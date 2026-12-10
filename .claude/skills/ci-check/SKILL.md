---
name: ci-check
description: Run the same quality checks as the CI pipeline and report the results. Use before committing, opening a pull request, or declaring a task done.
---

Run from the repository root, in this order (mirrors `.github/workflows/ci.yml`; if they differ, the workflow wins):

1. `pnpm lint`
2. `pnpm i18n:check`
3. `pnpm contrast:check`
4. `pnpm db:validate`
5. `pnpm format:check`
6. `pnpm typecheck`
7. `pnpm test`
8. `pnpm build`

Run every step even if one fails. Report pass or fail per step with the relevant error output. Say so when `test` only printed a "no tests yet" placeholder.

If asked to fix failures, fix the cause. Do not disable rules, loosen `tsconfig` or lower contrast minimums to get a pass.
