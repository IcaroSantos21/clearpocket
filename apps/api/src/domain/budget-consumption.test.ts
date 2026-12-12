import { describe, expect, it } from "vitest";
import {
  calculateBudgetConsumption,
  type BudgetLimit,
  type ConsumptionTransaction,
} from "./budget-consumption";

const FOOD = "food";
const HOUSING = "housing";
const MONTH = "2026-12";

const expense = (
  categoryId: string,
  amountCents: number,
  date = "2026-12-10",
  status: ConsumptionTransaction["status"] = "posted",
): ConsumptionTransaction => ({ categoryId, type: "expense", status, amountCents, date });

const limit = (categoryId: string, limitCents: number): BudgetLimit => ({ categoryId, limitCents });

const consume = (
  limits: BudgetLimit[],
  transactions: ConsumptionTransaction[],
  categoryIds = [FOOD],
) => calculateBudgetConsumption({ month: MONTH, categoryIds, limits, transactions });

describe("budget consumption", () => {
  it("computes spent, remaining and percentage: 300.00 of 1,000.00 is 30%", () => {
    const [food] = consume([limit(FOOD, 100_000)], [expense(FOOD, 20_000), expense(FOOD, 10_000)]);

    expect(food).toEqual({
      categoryId: FOOD,
      limitCents: 100_000,
      spentCents: 30_000,
      remainingCents: 70_000,
      percent: 30,
      state: "ok",
    });
  });

  it("counts only expenses of the month", () => {
    const [food] = consume(
      [limit(FOOD, 100_000)],
      [
        expense(FOOD, 10_000, "2026-12-01"),
        expense(FOOD, 10_000, "2026-12-31"),
        expense(FOOD, 99_999, "2026-11-30"),
        expense(FOOD, 99_999, "2027-01-01"),
        { ...expense(FOOD, 99_999), type: "income" },
      ],
    );

    expect(food?.spentCents).toBe(20_000);
  });

  it("counts only posted expenses: a planned one has not been spent yet", () => {
    const [food] = consume(
      [limit(FOOD, 100_000)],
      [expense(FOOD, 10_000), expense(FOOD, 50_000, "2026-12-20", "planned")],
    );

    expect(food?.spentCents).toBe(10_000);
  });

  it("counts only the category of each row", () => {
    const rows = consume(
      [limit(FOOD, 100_000), limit(HOUSING, 200_000)],
      [expense(FOOD, 10_000), expense(HOUSING, 150_000)],
      [FOOD, HOUSING],
    );

    expect(rows.map((row) => [row.categoryId, row.spentCents, row.percent])).toEqual([
      [FOOD, 10_000, 10],
      [HOUSING, 150_000, 75],
    ]);
  });

  it("has no limit, remaining, percentage or state change for a category without a budget", () => {
    const [food] = consume([], [expense(FOOD, 12_345)]);

    expect(food).toEqual({
      categoryId: FOOD,
      limitCents: null,
      spentCents: 12_345,
      remainingCents: null,
      percent: null,
      state: "none",
    });
  });

  it("shows zero spent for a category with a budget and no expenses", () => {
    const [food] = consume([limit(FOOD, 50_000)], []);

    expect(food).toMatchObject({ spentCents: 0, remainingCents: 50_000, percent: 0, state: "ok" });
  });

  it("keeps a negative remaining when the budget is exceeded: 1,200.00 of 1,000.00", () => {
    const [food] = consume([limit(FOOD, 100_000)], [expense(FOOD, 120_000)]);

    expect(food).toMatchObject({ remainingCents: -20_000, percent: 120, state: "exceeded" });
  });

  // Alerts: reaches 80% (inclusive), passes 100% (exclusive). Limit 1,000.00.
  it.each([
    [79_999, 79, "ok"],
    [80_000, 80, "nearLimit"],
    [99_999, 99, "nearLimit"],
    [100_000, 100, "nearLimit"],
    [100_001, 100, "exceeded"],
  ] as const)("spent %i of 100000 is %i%% and %s", (spent, percent, state) => {
    const [food] = consume([limit(FOOD, 100_000)], [expense(FOOD, spent)]);

    expect(food).toMatchObject({ percent, state });
  });

  it("rounds the percentage down, never up to a threshold", () => {
    // 79.99% must not read as 80%.
    const [food] = consume([limit(FOOD, 3)], [expense(FOOD, 2)]);

    expect(food).toMatchObject({ percent: 66, state: "ok" });
  });

  it("does not overflow with the maximum amount", () => {
    const max = 2_147_483_647;
    const [food] = consume([limit(FOOD, max)], [expense(FOOD, max), expense(FOOD, max)]);

    expect(food).toMatchObject({ spentCents: 2 * max, percent: 200, state: "exceeded" });
  });

  it("returns a row for each category asked, in order, and none for an empty list", () => {
    expect(consume([], [], [])).toEqual([]);
    expect(consume([], [], [HOUSING, FOOD]).map((row) => row.categoryId)).toEqual([HOUSING, FOOD]);
  });
});
