import { describe, expect, it } from "vitest";
import { generateAlerts, type AlertsInput, type PlannedBill } from "./alerts";

const today = "2026-12-10";

const item = (changes: Partial<PlannedBill>): PlannedBill => ({
  type: "expense",
  amountCents: 1_000,
  date: "2026-12-20",
  categoryId: "home",
  description: "Rent",
  ruleId: null,
  originalDate: null,
  transactionId: "t1",
  ...changes,
});
// Keeps NO_UPCOMING_INCOME out of the tests that are about something else.
const salary = item({ type: "income", date: "2027-01-05", amountCents: 1, description: "Salary" });

const alerts = (input: Partial<AlertsInput>) =>
  generateAlerts({ today, balanceCents: 100_000, planned: [salary], budgets: [], ...input });
const of = (type: string, input: Partial<AlertsInput>) =>
  alerts(input).filter((alert) => alert.type === type);

const budget = (spentCents: number, state: "ok" | "nearLimit" | "exceeded") => ({
  categoryId: "food",
  limitCents: 10_000,
  spentCents,
  remainingCents: 10_000 - spentCents,
  percent: spentCents / 100,
  state,
});

describe("generateAlerts (spec §8.4)", () => {
  it("has nothing to say for a healthy account", () => {
    expect(alerts({})).toEqual([]);
  });

  describe("BALANCE_BELOW_ZERO", () => {
    it("points to the first day the planned items take the balance below zero", () => {
      const planned = [
        salary,
        item({ date: "2026-12-20", amountCents: 80_000 }),
        item({ date: "2026-12-25", amountCents: 30_000 }),
        item({ date: "2026-12-28", amountCents: 30_000 }),
      ];

      expect(of("BALANCE_BELOW_ZERO", { planned })).toEqual([
        {
          type: "BALANCE_BELOW_ZERO",
          severity: "critical",
          params: { date: "2026-12-25", balanceCents: -10_000, windowEnd: "2027-01-31" },
        },
      ]);
    });

    it("nets the income and the expenses of the same day", () => {
      const planned = [
        salary,
        item({ date: "2026-12-20", amountCents: 150_000 }),
        item({ type: "income", date: "2026-12-20", amountCents: 50_000 }),
      ];

      expect(of("BALANCE_BELOW_ZERO", { planned })).toEqual([]);
    });

    it("applies overdue items today", () => {
      const planned = [salary, item({ date: "2026-12-01", amountCents: 110_000 })];

      expect(of("BALANCE_BELOW_ZERO", { planned })[0]?.params).toMatchObject({ date: today });
    });

    it("warns today when the balance is already negative", () => {
      expect(of("BALANCE_BELOW_ZERO", { balanceCents: -1 })[0]?.params).toMatchObject({
        date: today,
        balanceCents: -1,
      });
    });

    it("does not warn at exactly zero, nor about dates after the window", () => {
      const planned = [
        salary,
        item({ amountCents: 100_000 }),
        item({ date: "2027-02-01", amountCents: 1 }),
      ];

      expect(of("BALANCE_BELOW_ZERO", { planned })).toEqual([]);
    });
  });

  describe("budgets", () => {
    it("reports a category near its limit", () => {
      expect(alerts({ budgets: [budget(8_000, "nearLimit")] })).toEqual([
        {
          type: "BUDGET_NEAR_LIMIT",
          severity: "info",
          params: {
            categoryId: "food",
            month: "2026-12",
            percent: 80,
            spentCents: 8_000,
            limitCents: 10_000,
          },
        },
      ]);
    });

    it("reports an exceeded one only as exceeded", () => {
      expect(alerts({ budgets: [budget(10_100, "exceeded")] }).map((a) => a.type)).toEqual([
        "BUDGET_EXCEEDED",
      ]);
    });

    it("says nothing about a category within the limit", () => {
      expect(alerts({ budgets: [budget(7_900, "ok")] })).toEqual([]);
    });
  });

  describe("BILL_DUE_SOON", () => {
    it.each([
      ["2026-12-10", 0],
      ["2026-12-13", 3],
    ])("warns about a bill due on %s", (date, days) => {
      expect(of("BILL_DUE_SOON", { planned: [salary, item({ date })] })).toEqual([
        {
          type: "BILL_DUE_SOON",
          severity: "warning",
          params: {
            date,
            days,
            amountCents: 1_000,
            categoryId: "home",
            description: "Rent",
            ruleId: null,
            originalDate: null,
            transactionId: "t1",
          },
        },
      ]);
    });

    it.each(["2026-12-09", "2026-12-14"])("does not warn about one dated %s", (date) => {
      expect(of("BILL_DUE_SOON", { planned: [salary, item({ date })] })).toEqual([]);
    });

    it("is about expenses only", () => {
      const planned = [salary, item({ type: "income", date: today })];

      expect(of("BILL_DUE_SOON", { planned })).toEqual([]);
    });
  });

  describe("NO_UPCOMING_INCOME", () => {
    it("names the next month when it has no planned income", () => {
      const planned = [item({ type: "income", date: "2026-12-30" })];

      expect(alerts({ planned })).toEqual([
        { type: "NO_UPCOMING_INCOME", severity: "info", params: { month: "2027-01" } },
      ]);
    });

    it.each(["2027-01-01", "2027-01-31"])("is satisfied by an income on %s", (date) => {
      expect(alerts({ planned: [item({ type: "income", date })] })).toEqual([]);
    });
  });

  it("lists the most severe first", () => {
    const result = alerts({
      balanceCents: -5,
      planned: [item({ date: today })],
      budgets: [budget(8_000, "nearLimit"), { ...budget(11_000, "exceeded"), categoryId: "fun" }],
    });

    expect(result.map((alert) => alert.severity)).toEqual([
      "critical",
      "warning",
      "warning",
      "info",
      "info",
    ]);
  });
});
