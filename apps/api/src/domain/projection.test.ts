import { describe, expect, it } from "vitest";
import type { PlannedBill } from "./alerts";
import { projectBalance } from "./projection";

const TODAY = "2026-12-10";

const item = (date: string, amountCents: number, changes: Partial<PlannedBill> = {}) => ({
  type: "expense" as const,
  amountCents,
  date,
  categoryId: "housing",
  description: "",
  ruleId: null,
  originalDate: null,
  transactionId: "t",
  ...changes,
});

const project = (planned: PlannedBill[], balanceCents = 100_000, days = 30) =>
  projectBalance({ today: TODAY, days, balanceCents, planned });

const balanceOn = (result: ReturnType<typeof project>, date: string) =>
  result.series.find((day) => day.date === date)?.balanceCents;

describe("balance projection (spec §8.2)", () => {
  it("has one entry per day, from today to the end of the window", () => {
    const { series } = project([], 100_000, 30);

    expect(series).toHaveLength(31);
    expect(series[0]?.date).toBe("2026-12-10");
    expect(series.at(-1)?.date).toBe("2027-01-09");
    expect(series.every((day) => day.balanceCents === 100_000)).toBe(true);
  });

  it("applies each planned item on its day and carries the balance on", () => {
    const result = project([
      item("2026-12-20", 60_000),
      item("2026-12-20", 5_000),
      item("2026-12-30", 300_000, { type: "income" }),
    ]);

    expect(balanceOn(result, "2026-12-19")).toBe(100_000);
    expect(balanceOn(result, "2026-12-20")).toBe(35_000);
    expect(balanceOn(result, "2026-12-30")).toBe(335_000);
    expect(result.series.find((day) => day.date === "2026-12-20")).toMatchObject({
      incomeCents: 0,
      expensesCents: 65_000,
    });
  });

  it("includes the first and the last day of the window, and nothing after", () => {
    const result = project([
      item(TODAY, 1_000),
      item("2027-01-09", 2_000),
      item("2027-01-10", 4_000),
    ]);

    expect(result.series[0]?.balanceCents).toBe(99_000);
    expect(result.series.at(-1)?.balanceCents).toBe(97_000);
  });

  it("applies what is overdue today and says so", () => {
    const result = project([item("2026-12-01", 7_000)]);

    expect(result.series[0]?.balanceCents).toBe(93_000);
    expect(result.assumptions).toContainEqual({
      code: "OVERDUE_APPLIED_TODAY",
      params: { count: 1 },
    });
  });

  it("flags the first day that ends below zero, even if it recovers", () => {
    const result = project([
      item("2026-12-15", 150_000),
      item("2026-12-18", 500_000, { type: "income" }),
    ]);

    expect(result.firstNegativeDate).toBe("2026-12-15");
  });

  it("has no negative date at exactly zero", () => {
    expect(project([item("2026-12-15", 100_000)]).firstNegativeDate).toBeNull();
  });

  it("is negative from day one with a negative balance", () => {
    expect(project([], -1).firstNegativeDate).toBe(TODAY);
  });

  it("keeps the current balance and says what it leaves out, with nothing planned", () => {
    const result = project([]);

    expect(result.firstNegativeDate).toBeNull();
    expect(result.assumptions).toEqual([
      { code: "WINDOW", params: { from: TODAY, to: "2027-01-09", days: 30 } },
      { code: "UNREGISTERED_BILLS_EXCLUDED", params: {} },
    ]);
  });

  it("names each included rule once and counts the planned transactions", () => {
    const rent = { ruleId: "rent", transactionId: null, description: "Rent" };
    const result = project(
      [
        item("2026-12-20", 1, rent),
        item("2027-01-05", 1, rent),
        item("2026-12-12", 1),
        // Outside the window: not part of the projection.
        item("2027-03-01", 1, { ruleId: "yearly", transactionId: null }),
      ],
      100_000,
      30,
    );

    expect(result.assumptions.slice(1, -1)).toEqual([
      {
        code: "RECURRING_RULES_INCLUDED",
        params: { rules: [{ ruleId: "rent", categoryId: "housing", description: "Rent" }] },
      },
      { code: "PLANNED_TRANSACTIONS_INCLUDED", params: { count: 1 } },
    ]);
  });

  it("crosses a leap day", () => {
    const { series } = projectBalance({
      today: "2028-02-27",
      days: 3,
      balanceCents: 0,
      planned: [],
    });

    expect(series.map((day) => day.date)).toEqual([
      "2028-02-27",
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
    ]);
  });
});
