---
paths:
  - "apps/web/**"
---

# Web

- All visible text goes through `t()`, with keys `feature.element.property` in both `en.json` and `pt-BR.json`. Use i18next plurals, never concatenation.
- Format money and dates with `useFormatters()`, never by hand.
- Call the API with `apiFetch` inside TanStack Query; translate failures by `ApiError.code`.
- Reuse `components/ui` (Button, Input, Select, MoneyInput, Modal, Card, Badge) before writing new markup.
- Style with CSS Modules and the variables in `styles/tokens.css`; no raw colors in components. A new color pair is added to `scripts/check-contrast.ts`.
- The app is always dark. Orange (`--color-accent`) is for fills; orange text uses `--color-accent-text`. Meaning never depends on color alone.
- WCAG AA, keyboard accessible, labelled controls, usable at 360 px.
- Routes are declared in `app/router.tsx`; `/design` exists only in development and shows the base components.
