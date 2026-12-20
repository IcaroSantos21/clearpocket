import { describe, expect, it } from "vitest";
import { compareSpending, previousPeriod, type Expense } from "./insights";

let sequence = 0;
const expense = (date: string, amountCents: number, changes: Partial<Expense> = {}): Expense => ({
  id: `t${String((sequence += 1)).padStart(3, "0")}`,
  categoryId: "food",
  date,
  amountCents,
  description: "",
  ...changes,
});

const period = { from: "2026-12-01", to: "2026-12-19" };
const previous = { from: "2026-11-01", to: "2026-11-19" };

const compare = (expenses: Expense[]) => compareSpending({ period, previous, expenses });

const pair = (before: number, now: number) =>
  compare([expense("2026-11-10", before), expense("2026-12-10", now)]);

describe("the previous period", () => {
  it.each([
    ["the same days of the month before", "2026-12-01", "2026-12-19", "2026-11-01", "2026-11-19"],
    ["a whole month with a whole month", "2026-11-01", "2026-11-30", "2026-10-01", "2026-10-31"],
    ["the end of a shorter month", "2026-03-01", "2026-03-30", "2026-02-01", "2026-02-28"],
    ["a leap February", "2028-03-01", "2028-03-31", "2028-02-01", "2028-02-29"],
    ["across the year", "2027-01-01", "2027-01-15", "2026-12-01", "2026-12-15"],
    ["the same length before, mid month", "2026-12-10", "2026-12-19", "2026-11-30", "2026-12-09"],
    ["the same length before, many months", "2026-11-01", "2026-12-31", "2026-09-01", "2026-10-31"],
  ])("is %s", (_label, from, to, previousFrom, previousTo) => {
    expect(previousPeriod({ from, to })).toEqual({ from: previousFrom, to: previousTo });
  });
});

describe("spending insights (spec §8.3)", () => {
  it("reports an increase above 15% and above R$ 50", () => {
    expect(pair(20_000, 30_000)).toEqual([
      {
        code: "SPENDING_INCREASED",
        params: {
          categoryId: "food",
          currentCents: 30_000,
          previousCents: 20_000,
          increaseCents: 10_000,
          percent: 50,
          topTransactions: [
            expect.objectContaining({ date: "2026-12-10", amountCents: 30_000, description: "" }),
          ],
        },
      },
    ]);
  });

  it.each([
    ["exactly R$ 50", 10_000, 15_000],
    ["exactly 15%", 100_000, 115_000],
    ["above 15% only", 10_000, 14_000],
    ["above R$ 50 only", 100_000, 110_000],
    ["a decrease", 50_000, 10_000],
  ])("ignores %s", (_label, before, now) => {
    expect(pair(before, now)).toEqual([]);
  });

  it.each([
    ["one cent above R$ 50", 10_000, 15_001],
    ["one cent above 15%", 100_000, 115_001],
  ])("reports %s", (_label, before, now) => {
    expect(pair(before, now)).toHaveLength(1);
  });

  it("calls spending with nothing before new, without a percentage", () => {
    const [insight] = compare([expense("2026-12-10", 5_001)]);

    expect(insight).toMatchObject({
      code: "NEW_SPENDING",
      params: { previousCents: 0, increaseCents: 5_001, percent: null },
    });
    expect(compare([expense("2026-12-10", 5_000)])).toEqual([]);
  });

  it("sums each category apart and lists the largest increase first", () => {
    const insights = compare([
      expense("2026-12-02", 4_000),
      expense("2026-12-03", 4_000),
      expense("2026-12-04", 90_000, { categoryId: "leisure" }),
    ]);

    expect(insights.map((item) => item.params.categoryId)).toEqual(["leisure", "food"]);
  });

  it("returns the three largest transactions of the period behind each one", () => {
    const [insight] = compare([
      expense("2026-12-01", 1_000),
      expense("2026-12-02", 9_000),
      expense("2026-12-03", 3_000),
      expense("2026-12-04", 7_000),
      expense("2026-11-04", 1_000),
    ]);

    expect(insight?.params.topTransactions.map((item) => item.amountCents)).toEqual([
      9_000, 7_000, 3_000,
    ]);
  });

  it("counts both ends of each period and nothing outside them", () => {
    const [insight] = compare([
      expense("2026-10-31", 99_000),
      expense("2026-11-01", 1_000),
      expense("2026-11-19", 1_000),
      expense("2026-11-20", 99_000),
      expense("2026-12-01", 5_000),
      expense("2026-12-19", 5_000),
      expense("2026-12-20", 99_000),
    ]);

    expect(insight?.params).toMatchObject({ previousCents: 2_000, currentCents: 10_000 });
  });

  it("has nothing to say without expenses", () => {
    expect(compare([])).toEqual([]);
  });
});
