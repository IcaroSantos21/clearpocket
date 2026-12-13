import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, json, safeToSpend, stubApi, summary, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const loggedIn = () => json(200, user, { "X-CSRF-Token": "token-1" });

const open = async (handlers: Parameters<typeof stubApi>[0] = {}) => {
  const api = stubApi({ "GET /auth/me": loggedIn, ...handlers });
  const view = renderApp("/");
  await screen.findByRole("heading", { level: 1, name: "Dashboard" });
  return { api, ...view };
};

const region = (name: string) => within(screen.getByRole("region", { name }));

describe("dashboard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 10) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows safe-to-spend with the reason for its horizon", async () => {
    const { api } = await open({
      "GET /dashboard/safe-to-spend": () =>
        json(200, {
          ...safeToSpend,
          safeToSpendCents: 30_000,
          horizonDate: "2026-12-29",
          horizonRule: "nextIncome",
          balanceCents: 90_000,
          expensesCents: 60_000,
        }),
    });
    const card = region("Safe to spend");

    expect(await card.findByText("R$300.00")).toBeTruthy();
    expect(
      card.getByText("Calculated until Dec 29, 2026, the day before your next income."),
    ).toBeTruthy();
    expect(card.getByText("R$900.00")).toBeTruthy();
    expect(card.getByText("R$600.00")).toBeTruthy();
    expect(card.queryByText(/short/)).toBeNull();
    // The date is the user's, not the server's.
    expect(api.calls("GET /dashboard/safe-to-spend")[0]?.query.get("today")).toBe("2026-12-10");
  });

  it("shows a shortfall with a minus sign and says it in words", async () => {
    await open({
      "GET /dashboard/safe-to-spend": () =>
        json(200, { ...safeToSpend, safeToSpendCents: -40_000 }),
    });
    const card = region("Safe to spend");

    expect(await card.findByText("−R$400.00")).toBeTruthy();
    expect(
      card.getByText("You are R$400.00 short to cover your bills until Jan 31, 2027."),
    ).toBeTruthy();
    expect(
      card.getByText(
        "Calculated until Jan 31, 2027 because there is no registered income after that.",
      ),
    ).toBeTruthy();
  });

  it("has a card for the balance, the income and the expenses of the month", async () => {
    await open({
      "GET /dashboard/summary": () =>
        json(200, {
          ...summary,
          balanceCents: -5_000,
          incomeCents: 300_000,
          expensesCents: 40_000,
        }),
    });

    expect(await region("Current balance").findByText("−R$50.00")).toBeTruthy();
    expect(region("Income this month").getByText("R$3,000.00")).toBeTruthy();
    expect(region("Expenses this month").getByText("R$400.00")).toBeTruthy();
  });

  it("says when the numbers could not be loaded and tries again", async () => {
    const { api, actor } = await open({
      "GET /dashboard/safe-to-spend": () => apiError(400, "VALIDATION_ERROR"),
    });
    const card = region("Safe to spend");
    expect((await card.findByRole("alert")).textContent).toBe(
      "Check the information and try again.",
    );

    api.handlers["GET /dashboard/safe-to-spend"] = () =>
      json(200, { ...safeToSpend, safeToSpendCents: 1_234 });
    await actor.click(card.getByRole("button", { name: "Try again" }));

    expect(await card.findByText("R$12.34")).toBeTruthy();
  });
});
