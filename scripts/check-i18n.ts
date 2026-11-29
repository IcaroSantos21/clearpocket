import { readFileSync } from "node:fs";

const LOCALES_DIR = new URL("../apps/web/src/i18n/locales/", import.meta.url);
const BASE_LOCALE = "en";
const OTHER_LOCALES = ["pt-BR"];

interface Json {
  [key: string]: string | Json;
}

function load(locale: string): Json {
  return JSON.parse(readFileSync(new URL(`${locale}.json`, LOCALES_DIR), "utf8")) as Json;
}

function flattenKeys(obj: Json, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [path] : flattenKeys(value, path);
  });
}

const baseKeys = new Set(flattenKeys(load(BASE_LOCALE)));

for (const locale of OTHER_LOCALES) {
  const keys = new Set(flattenKeys(load(locale)));
  const missing = [...baseKeys].filter((key) => !keys.has(key));
  const extra = [...keys].filter((key) => !baseKeys.has(key));

  for (const key of missing) console.error(`[${locale}] missing key: ${key}`);
  for (const key of extra) console.error(`[${locale}] extra key: ${key}`);

  if (missing.length > 0 || extra.length > 0) process.exitCode = 1;
}

if (process.exitCode !== 1) console.log("i18n: all locales have the same keys");
