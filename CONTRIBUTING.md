# Contributing to ClearPocket

Thanks for helping out. This guide explains how work flows from an issue to the `main` branch. The project documents in [`docs/`](docs/) have the full context (requirements, business rules, architecture).

## Workflow

1. Pick an issue (or open one using a template). Check its milestone: phases are worked in order.
2. Create a branch from an updated `main`.
3. Commit in small steps using the commit pattern below.
4. Open a pull request that links the issue.
5. Wait for the checks to pass, then merge with **squash**.

The rule of thumb is **one issue, one branch, one pull request**.

`main` is protected: nothing is pushed to it directly.

## Branches

Name format:

```
<type>/<issue-number>-<short-description>
```

Examples:

```
feat/12-register-endpoint
fix/48-negative-projection
docs/10-contributing-guide
chore/3-docker-compose
```

Use lowercase and hyphens. The type is one of the commit types below.

## Commits

ClearPocket follows [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) with an optional emoji:

```
:emoji: <type>(scope): <description>
```

Emoji and scope are optional, but the project uses them consistently.

### Types

| Type | Use it for | Emoji |
|---|---|---|
| `feat` | A new feature | ✨ `:sparkles:` |
| `fix` | A bug fix | 🐛 `:bug:` |
| `docs` | Documentation only | 📚 `:books:` |
| `style` | Formatting, whitespace, lint (no logic change) | 🎨 `:art:` |
| `refactor` | Code change that keeps the behavior | ♻️ `:recycle:` |
| `test` | Adding or changing tests | ✅ `:white_check_mark:` |
| `build` | Build files and dependencies | 📦 `:package:` |
| `chore` | Tooling, configuration, maintenance | 🔧 `:wrench:` |

### Scopes

`api`, `web`, `shared`, `domain`, `db`, `i18n`, `infra`. Leave the scope out when a change is not tied to one area.

### Rules

- Write the description in **English**, in the imperative mood and lowercase: `add`, `fix`, `remove`.
- Keep the first line short (about 72 characters).
- One logical change per commit.
- Reference the issue in the body or in the pull request, not in the first line.

### Examples

```bash
git commit -m ":sparkles: feat(api): add POST /auth/register"
git commit -m ":white_check_mark: test(domain): add safe-to-spend cases A, B and C"
git commit -m ":wrench: chore(infra): add docker compose with postgres"
git commit -m ":books: docs: add contributing guide"
```

## Pull requests

- The **title follows the commit pattern**, because the squash merge turns it into the commit on `main`.
- Link the issue in the description:
  - `Closes #N` when the pull request finishes the issue.
  - `Refs #N` when it is only part of it.
- Fill in the checklist from the template.
- Add screenshots for visual changes.
- Keep the pull request focused. Unrelated changes go in a separate one.

## Code conventions

- **Language:** code, comments, commits, issues and documentation are written in English. The interface is the only place with Portuguese, through the i18n files.
- **TypeScript** in strict mode.
- **Money** is always an integer in cents (`amountCents`). Never use floating point.
- **Dates** are pure calendar dates (`YYYY-MM-DD`) with no timezone.
- **Business rules** live in pure functions in the `domain` layer and are written test-first.
- **API responses** never contain translated text, only codes and parameters. The frontend translates.
- **UI text** goes in both `en.json` and `pt-BR.json`.

## Definition of done

A pull request is ready to merge when:

- [ ] Tests pass and types are clean
- [ ] Both languages are translated (when the UI changed)
- [ ] Accessibility was checked (contrast, keyboard, labels)
- [ ] Documentation was updated when needed
- [ ] The commit pattern is respected in the pull request title
