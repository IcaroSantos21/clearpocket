import { describe, expect, it } from "vitest";
import { calculateBalance, type BalanceEntry } from "./balance";

const entry = (changes: Partial<BalanceEntry>): BalanceEntry => ({
  type: "expense",
  status: "posted",
  amountCents: 1_000,
  ...changes,
});

describe("calculateBalance (spec §7)", () => {
  it("returns the opening balance for an empty account", () => {
    expect(calculateBalance({ openingBalanceCents: 90_000, transactions: [] })).toBe(90_000);
  });

  it("adds posted income and subtracts posted expenses", () => {
    const transactions = [
      entry({ type: "income", amountCents: 200_000 }),
      entry({ amountCents: 75_000 }),
      entry({ amountCents: 4_590 }),
    ];

    expect(calculateBalance({ openingBalanceCents: 10_000, transactions })).toBe(130_410);
  });

  it("ignores planned transactions", () => {
    const transactions = [
      entry({ type: "income", status: "planned", amountCents: 500_000 }),
      entry({ status: "planned", amountCents: 80_000 }),
    ];

    expect(calculateBalance({ openingBalanceCents: 10_000, transactions })).toBe(10_000);
  });

  it("stays negative when expenses are above what there is", () => {
    const transactions = [entry({ amountCents: 90_000 })];

    expect(calculateBalance({ openingBalanceCents: 50_000, transactions })).toBe(-40_000);
  });
});
