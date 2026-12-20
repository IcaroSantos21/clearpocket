import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, categories, json, safeToSpend, stubApi, summary, user } from "../../../test/api";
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

  it("tables the income and expenses of each month behind the chart", async () => {
    await open({
      "GET /dashboard/summary": () =>
        json(200, {
          ...summary,
          months: [
            { month: "2026-11", incomeCents: 0, expensesCents: 12_000 },
            { month: "2026-12", incomeCents: 300_000, expensesCents: 40_000 },
          ],
        }),
    });

    const table = await region("Income and expenses").findByRole("table");
    const rows = within(table)
      .getAllByRole("row")
      .map((row) => [...row.querySelectorAll("th, td")].map((cell) => cell.textContent));
    expect(rows).toEqual([
      ["Month", "Income", "Expenses"],
      ["November 2026", "R$0.00", "R$120.00"],
      ["December 2026", "R$3,000.00", "R$400.00"],
    ]);
  });

  it("ranks the spending by category, with its share, and folds the rest", async () => {
    const id = (n: number) => String(categories[n]?.id);
    await open({
      "GET /dashboard/summary": () =>
        json(200, {
          ...summary,
          categories: [
            { categoryId: id(0), spentCents: 5_000 },
            { categoryId: id(1), spentCents: 2_000 },
            { categoryId: id(2), spentCents: 1_500 },
            { categoryId: id(3), spentCents: 1_000 },
            { categoryId: "gone-1", spentCents: 300 },
            { categoryId: "gone-2", spentCents: 200 },
          ],
        }),
    });
    const card = region("Spending by category");

    await card.findByText("Food");
    expect(card.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "1Food50%R$50.00",
      "2Housing20%R$20.00",
      "3Pets15%R$15.00",
      "4Old gym10%R$10.00",
      "5Other categories5%R$5.00",
    ]);
  });

  it("says when there is nothing to draw", async () => {
    await open();

    expect(
      await region("Spending by category").findByText("Nothing spent this month yet."),
    ).toBeTruthy();
    expect(
      await region("Income and expenses").findByText("No income or expenses in this period yet."),
    ).toBeTruthy();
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

  const alerts = [
    {
      type: "BALANCE_BELOW_ZERO",
      severity: "critical",
      params: { date: "2026-12-25", balanceCents: -10_000, windowEnd: "2027-01-31" },
    },
    {
      type: "BILL_DUE_SOON",
      severity: "warning",
      params: {
        date: "2026-12-12",
        days: 2,
        amountCents: 12_000,
        categoryId: String(categories[1]?.id),
        description: "Rent",
        ruleId: null,
        originalDate: null,
        transactionId: "t1",
      },
    },
    {
      type: "BUDGET_EXCEEDED",
      severity: "warning",
      params: {
        categoryId: String(categories[0]?.id),
        month: "2026-12",
        percent: 110,
        spentCents: 11_000,
        limitCents: 10_000,
      },
    },
    { type: "NO_UPCOMING_INCOME", severity: "info", params: { month: "2027-01" } },
  ];
  const withAlerts = { "GET /alerts": () => json(200, { items: alerts }) };
  const messages = () =>
    region("Alerts")
      .getAllByRole("listitem")
      .map((item) => item.querySelector("p")?.textContent);

  it("translates each alert from its type and params", async () => {
    await open(withAlerts);
    await screen.findByRole("region", { name: "Alerts" });
    await region("Alerts").findByText(/Food/);

    expect(messages()).toEqual([
      "Critical: Your balance is forecast to reach −R$100.00 on Dec 25, 2026.",
      "Warning: Rent (R$120.00) is due in 2 days.",
      "Warning: Food is over its budget: R$110.00 of R$100.00.",
      "Notice: No income is registered for January 2027.",
    ]);
  });

  it("dismisses what is not critical, and remembers it", async () => {
    const { actor, unmount } = await open(withAlerts);
    await screen.findByRole("region", { name: "Alerts" });

    const buttons = region("Alerts").getAllByRole("button", { name: /Dismiss/ });
    expect(buttons).toHaveLength(3);
    await actor.click(buttons[0] as HTMLElement);
    expect(region("Alerts").queryByText(/due in 2 days/)).toBeNull();

    unmount();
    await open(withAlerts);
    await screen.findByRole("region", { name: "Alerts" });
    expect(region("Alerts").queryByText(/due in 2 days/)).toBeNull();
    expect(region("Alerts").getByText(/forecast/)).toBeTruthy();
  });

  it("has no banner without alerts", async () => {
    await open();
    await region("Upcoming bills").findByText("No bills in the next 30 days.");

    expect(screen.queryByRole("region", { name: "Alerts" })).toBeNull();
  });

  it("lists the upcoming bills by due date, saying how near each is", async () => {
    const bill = (date: string, days: number, description: string) => ({
      date,
      days,
      description,
      amountCents: 1_000,
      categoryId: String(categories[1]?.id),
      ruleId: null,
      originalDate: null,
      transactionId: date,
    });
    await open({
      "GET /dashboard/summary": () =>
        json(200, {
          ...summary,
          upcomingBills: [
            bill("2026-12-09", -1, "Water"),
            bill("2026-12-10", 0, "Gas"),
            bill("2026-12-20", 10, ""),
          ],
        }),
    });
    const card = region("Upcoming bills");

    await card.findByText("Water");
    expect(card.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "WaterOverdue by 1 day · Dec 9, 2026R$10.00",
      "GasDue today · Dec 10, 2026R$10.00",
      "HousingDue in 10 days · Dec 20, 2026R$10.00",
    ]);
  });

  it("offers to mark as posted only what is still an occurrence", async () => {
    const bill = (description: string, changes: object) => ({
      date: "2026-12-12",
      days: 2,
      description,
      amountCents: 1_000,
      categoryId: String(categories[1]?.id),
      ruleId: "0199a1b2-0000-7000-8000-000000000301",
      originalDate: null,
      transactionId: null,
      ...changes,
    });
    await open({
      "GET /dashboard/summary": () =>
        json(200, {
          ...summary,
          upcomingBills: [
            bill("Rent", { originalDate: "2026-12-12" }),
            bill("Stored", { transactionId: "0199a1b2-0000-7000-8000-000000000201" }),
          ],
        }),
    });
    const card = region("Upcoming bills");

    await card.findByText("Rent");
    expect(card.getAllByRole("button", { name: /posted/ })).toEqual([
      card.getByRole("button", { name: "Mark as posted: Rent" }),
    ]);
  });
});
