import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, categories, json, stubApi, user } from "../../../test/api";
import { renderApp } from "../../../test/render";

const HOUSING = String(categories[1]?.id);

const day = (date: string, balanceCents: number, expensesCents = 0) => ({
  date,
  balanceCents,
  incomeCents: 0,
  expensesCents,
});

const projection = (firstNegativeDate: string | null, assumptions: object[] = []) => ({
  series: [
    day("2026-12-10", 100_000),
    day("2026-12-11", 100_000),
    day("2026-12-20", -50_000, 150_000),
    day("2027-01-09", -50_000),
  ],
  firstNegativeDate,
  assumptions: [
    { code: "WINDOW", params: { from: "2026-12-10", to: "2027-01-09", days: 30 } },
    ...assumptions,
    { code: "UNREGISTERED_BILLS_EXCLUDED", params: {} },
  ],
});

const open = async (handlers: Parameters<typeof stubApi>[0] = {}, path = "/projection") => {
  const api = stubApi({
    "GET /auth/me": () => json(200, user, { "X-CSRF-Token": "token-1" }),
    "GET /projection": () => json(200, projection("2026-12-20")),
    ...handlers,
  });
  const view = renderApp(path);
  await screen.findByRole("heading", { name: "Projection", level: 1 });
  return { api, ...view };
};

const assumptions = () =>
  within(screen.getByRole("region", { name: "What this forecast assumes" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

describe("projection screen", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 10) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("says when the balance first goes below zero", async () => {
    const { api } = await open();

    expect(await screen.findByText("Your balance goes below zero on Dec 20, 2026.")).toBeTruthy();
    expect(api.calls("GET /projection")[0]?.query.toString()).toBe("today=2026-12-10&days=30");
  });

  it("says so when it never does", async () => {
    await open({ "GET /projection": () => json(200, projection(null)) });

    expect(
      await screen.findByText(
        "Your balance does not go below zero from today through Jan 9, 2027.",
      ),
    ).toBeTruthy();
  });

  it("tables the days that change for those who cannot see the chart", async () => {
    await open();

    const table = await screen.findByRole("table", { name: "Projected balance" });
    expect(
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual(["Dec 10, 2026R$1,000.00", "Dec 20, 2026−R$500.00", "Jan 9, 2027−R$500.00"]);
  });

  it("lists the assumptions beside the chart, with plurals", async () => {
    await open({
      "GET /projection": () =>
        json(
          200,
          projection(null, [
            {
              code: "RECURRING_RULES_INCLUDED",
              params: {
                rules: [
                  { ruleId: "a", categoryId: HOUSING, description: "Rent" },
                  { ruleId: "b", categoryId: HOUSING, description: "" },
                ],
              },
            },
            { code: "PLANNED_TRANSACTIONS_INCLUDED", params: { count: 1 } },
            { code: "OVERDUE_APPLIED_TODAY", params: { count: 2 } },
          ]),
        ),
    });
    await screen.findByRole("table");

    // The category names arrive after the forecast.
    await vi.waitFor(() =>
      expect(assumptions()).toEqual([
        "From Dec 10, 2026 to Jan 9, 2027 (30 days).",
        "Recurring items: Rent, Housing.",
        "1 planned transaction.",
        "2 overdue items counted today.",
        "Bills you have not registered are not included.",
      ]),
    );
  });

  it("changes the window and keeps it in the address", async () => {
    const { api, actor, router } = await open();
    await screen.findByRole("table");

    await actor.click(screen.getByRole("radio", { name: "90 days" }));

    await vi.waitFor(() =>
      expect(api.calls("GET /projection").at(-1)?.query.get("days")).toBe("90"),
    );
    expect(router.state.location.search).toBe("?days=90");
  });

  it("starts at the window of the address, ignoring one it does not offer", async () => {
    const { api } = await open({}, "/projection?days=45");
    await screen.findByRole("table");

    expect(api.calls("GET /projection")[0]?.query.get("days")).toBe("30");
    expect(screen.getByRole("radio", { name: "30 days" })).toHaveProperty("checked", true);
  });

  it("offers to try again when it cannot be loaded", async () => {
    // A 4xx is not retried on its own, so the button shows at once.
    await open({ "GET /projection": () => apiError(400, "VALIDATION_ERROR") });

    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
