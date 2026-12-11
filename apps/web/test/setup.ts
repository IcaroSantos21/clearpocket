import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import i18n from "../src/i18n";
import { clearCsrfToken } from "../src/lib/api-client";

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  clearCsrfToken();
  localStorage.clear();
  vi.unstubAllGlobals();
});
