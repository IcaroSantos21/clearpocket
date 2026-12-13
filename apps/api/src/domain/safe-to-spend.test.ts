import { describe, expect, it } from "vitest";
import { calculateSafeToSpend, type PlannedEntry } from "./safe-to-spend";

const income = (date: string, amountCents: number): PlannedEntry => ({
  type: "income",
  date,
  amountCents,
});
const expense = (date: string, amountCents: number): PlannedEntry => ({
  type: "expense",
  date,
  amountCents,
});

const today = "2026-12-10";
const calculate = (balanceCents: number, planned: PlannedEntry[], on = today) =>
  calculateSafeToSpend({ today: on, balanceCents, planned });

describe("calculateSafeToSpend (spec §8.1)", () => {
  it("case A: with the next income registered, stops the day before it", () => {
    const result = calculate(90_000, [
      income("2026-12-30", 300_000),
      expense("2026-12-20", 60_000),
    ]);

    expect(result).toEqual({
      safeToSpendCents: 30_000,
      horizonDate: "2026-12-29",
      horizonRule: "nextIncome",
      balanceCents: 90_000,
      incomeCents: 0,
      expensesCents: 60_000,
    });
  });

  it("case B: without a registered income, goes to the end of the next month", () => {
    const result = calculate(220_000, [
      expense("2026-12-20", 100_000),
      expense("2027-01-20", 100_000),
    ]);

    expect(result).toMatchObject({
      safeToSpendCents: 20_000,
      horizonDate: "2027-01-31",
      horizonRule: "endOfNextMonth",
      expensesCents: 200_000,
    });
  });

  it("case C: expenses above the balance stay negative", () => {
    expect(calculate(50_000, [expense("2026-12-20", 90_000)]).safeToSpendCents).toBe(-40_000);
  });

  it("counts an expense dated on the horizon and not one after it", () => {
    const result = calculate(100_000, [
      income("2026-12-30", 1),
      expense("2026-12-29", 10_000),
      expense("2026-12-30", 20_000),
    ]);

    expect(result.safeToSpendCents).toBe(90_000);
  });

  it("counts planned expenses and income that are overdue or dated today", () => {
    const result = calculate(100_000, [
      expense("2026-11-05", 10_000),
      expense(today, 5_000),
      income("2026-12-01", 2_000),
      income("2026-12-30", 300_000),
    ]);

    expect(result).toMatchObject({
      safeToSpendCents: 87_000,
      incomeCents: 2_000,
      expensesCents: 15_000,
      horizonDate: "2026-12-29",
    });
  });

  it("takes an income dated today or earlier as no next income", () => {
    expect(calculate(0, [income(today, 1_000)])).toMatchObject({
      safeToSpendCents: 1_000,
      horizonRule: "endOfNextMonth",
    });
  });

  it("picks the earliest of several future incomes, whatever the order", () => {
    const result = calculate(0, [income("2027-01-30", 1), income("2026-12-15", 1)]);

    expect(result.horizonDate).toBe("2026-12-14");
  });

  it("has today as horizon when the income comes tomorrow", () => {
    const result = calculate(10_000, [income("2026-12-11", 99_000), expense(today, 4_000)]);

    expect(result).toMatchObject({ horizonDate: today, safeToSpendCents: 6_000 });
  });

  it.each([
    ["2027-01-15", "2027-02-28"],
    ["2028-01-31", "2028-02-29"],
    ["2026-11-30", "2026-12-31"],
    ["2026-12-31", "2027-01-31"],
  ])("from %s, the default horizon is %s", (on, horizon) => {
    expect(calculate(0, [], on).horizonDate).toBe(horizon);
  });

  it("is the balance itself for an account with nothing planned", () => {
    expect(calculate(12_345, []).safeToSpendCents).toBe(12_345);
  });
});
