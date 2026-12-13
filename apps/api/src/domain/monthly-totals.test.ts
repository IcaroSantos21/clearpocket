import { describe, expect, it } from "vitest";
import { monthlyTotals, spendingByCategory } from "./monthly-totals";

const entry = (date: string, amountCents: number, type: "income" | "expense" = "expense") => ({
  date,
  type,
  amountCents,
});

describe("monthlyTotals (DSH-04)", () => {
  it("has one row per month up to this one, oldest first, with zeros where nothing was", () => {
    const rows = monthlyTotals("2027-02-10", 4, [
      entry("2026-11-01", 100),
      entry("2026-11-30", 200),
      entry("2027-02-28", 5_000, "income"),
      entry("2027-02-01", 700),
    ]);

    expect(rows).toEqual([
      { month: "2026-11", incomeCents: 0, expensesCents: 300 },
      { month: "2026-12", incomeCents: 0, expensesCents: 0 },
      { month: "2027-01", incomeCents: 0, expensesCents: 0 },
      { month: "2027-02", incomeCents: 5_000, expensesCents: 700 },
    ]);
  });

  it("leaves out what is outside the period", () => {
    const rows = monthlyTotals("2026-12-10", 1, [entry("2026-11-30", 1), entry("2027-01-01", 2)]);

    expect(rows).toEqual([{ month: "2026-12", incomeCents: 0, expensesCents: 0 }]);
  });
});

describe("spendingByCategory (DSH-04)", () => {
  it("adds up each category, the largest first", () => {
    const rows = spendingByCategory([
      { categoryId: "fun", amountCents: 100 },
      { categoryId: "food", amountCents: 300 },
      { categoryId: "fun", amountCents: 50 },
    ]);

    expect(rows).toEqual([
      { categoryId: "food", spentCents: 300 },
      { categoryId: "fun", spentCents: 150 },
    ]);
  });
});
