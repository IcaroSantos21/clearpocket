import { readFileSync } from "node:fs";

const TOKENS_FILE = new URL("../apps/web/src/styles/tokens.css", import.meta.url);

interface Pair {
  fg: string;
  bg: string;
  min: number;
  use: string;
}

// WCAG AA: 4.5 for normal text, 3 for UI components and focus indicators.
const PAIRS: Pair[] = [
  { fg: "color-text", bg: "color-bg", min: 4.5, use: "body text" },
  { fg: "color-text", bg: "color-surface", min: 4.5, use: "text on cards" },
  { fg: "color-text", bg: "color-field", min: 4.5, use: "text in inputs" },
  { fg: "color-text-muted", bg: "color-bg", min: 4.5, use: "secondary text" },
  { fg: "color-text-muted", bg: "color-surface", min: 4.5, use: "secondary text on cards" },
  { fg: "color-text-muted", bg: "color-field", min: 4.5, use: "placeholder and hints" },
  { fg: "color-on-accent", bg: "color-accent", min: 4.5, use: "primary button" },
  { fg: "color-on-accent", bg: "color-accent-hover", min: 4.5, use: "primary button hover" },
  { fg: "color-accent-text", bg: "color-bg", min: 4.5, use: "links" },
  { fg: "color-accent-text", bg: "color-surface", min: 4.5, use: "links on cards" },
  { fg: "color-positive", bg: "color-bg", min: 4.5, use: "positive text" },
  { fg: "color-positive", bg: "color-surface", min: 4.5, use: "positive text on cards" },
  { fg: "color-negative", bg: "color-bg", min: 4.5, use: "negative text" },
  { fg: "color-negative", bg: "color-surface", min: 4.5, use: "negative text on cards" },
  { fg: "color-negative", bg: "color-field", min: 4.5, use: "error message in forms" },
  { fg: "color-positive-on-bg", bg: "color-positive-bg", min: 4.5, use: "positive badge" },
  { fg: "color-negative-on-bg", bg: "color-negative-bg", min: 4.5, use: "negative badge" },
  { fg: "color-warning-on-bg", bg: "color-warning-bg", min: 4.5, use: "warning badge" },
  { fg: "color-positive", bg: "color-field", min: 3, use: "budget bar, within the limit" },
  { fg: "color-warning-on-bg", bg: "color-field", min: 3, use: "budget bar, near the limit" },
  { fg: "color-negative", bg: "color-field", min: 3, use: "budget bar, exceeded" },
  { fg: "color-on-highlight", bg: "color-highlight", min: 4.5, use: "text on the light card" },
  {
    fg: "color-muted-on-highlight",
    bg: "color-highlight",
    min: 4.5,
    use: "hint on the light card",
  },
  { fg: "color-negative-on-highlight", bg: "color-highlight", min: 4.5, use: "shortfall" },
  { fg: "color-chart-income", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-expenses", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-1", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-2", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-3", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-4", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-5", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-chart-rest", bg: "color-surface", min: 3, use: "chart series" },
  { fg: "color-on-accent", bg: "color-chart-1", min: 4.5, use: "rank number" },
  { fg: "color-on-accent", bg: "color-chart-2", min: 4.5, use: "rank number" },
  { fg: "color-on-accent", bg: "color-chart-3", min: 4.5, use: "rank number" },
  { fg: "color-on-accent", bg: "color-chart-4", min: 4.5, use: "rank number" },
  { fg: "color-on-accent", bg: "color-chart-5", min: 4.5, use: "rank number" },
  { fg: "color-on-accent", bg: "color-chart-rest", min: 4.5, use: "rank number" },
  { fg: "color-border-strong", bg: "color-bg", min: 3, use: "control border on page" },
  { fg: "color-border-strong", bg: "color-surface", min: 3, use: "control border on cards" },
  { fg: "color-border-strong", bg: "color-field", min: 3, use: "input border" },
  { fg: "color-text", bg: "color-bg", min: 3, use: "focus ring on the page" },
  { fg: "color-accent", bg: "color-surface", min: 3, use: "active item marker" },
];

function readTokens(): Map<string, string> {
  const css = readFileSync(TOKENS_FILE, "utf8");
  const tokens = new Map<string, string>();
  for (const match of css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\b/g)) {
    const name = match[1];
    const hex = match[2];
    if (name && hex) tokens.set(name, hex);
  }
  return tokens;
}

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const tokens = readTokens();

for (const { fg, bg, min, use } of PAIRS) {
  const fgHex = tokens.get(fg);
  const bgHex = tokens.get(bg);

  if (!fgHex || !bgHex) {
    console.error(`FAIL  unknown token in pair ${fg} / ${bg}`);
    process.exitCode = 1;
    continue;
  }

  const ratio = contrast(fgHex, bgHex);
  const ok = ratio >= min;
  console.log(`${ok ? "PASS" : "FAIL"}  ${ratio.toFixed(2)} (min ${min})  ${use}: ${fg} on ${bg}`);
  if (!ok) process.exitCode = 1;
}
