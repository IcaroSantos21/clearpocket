import { describe, expect, it } from "vitest";
import { expandOccurrences, type OccurrenceRule } from "./occurrences";

const rule = (id: string, changes: Partial<OccurrenceRule> = {}): OccurrenceRule => ({
  id,
  categoryId: "housing",
  type: "expense",
  amountCents: 150_000,
  description: "Rent",
  frequency: "monthly",
  dueDay: 5,
  startDate: "2026-01-01",
  endDate: null,
  ...changes,
});

describe("expanding rules into occurrences", () => {
  it("returns one occurrence per date, carrying the data of its rule", () => {
    const occurrences = expandOccurrences([rule("rent")], "2026-12-01", "2027-01-31");

    expect(occurrences).toEqual([
      {
        ruleId: "rent",
        originalDate: "2026-12-05",
        date: "2026-12-05",
        categoryId: "housing",
        type: "expense",
        amountCents: 150_000,
        description: "Rent",
      },
      {
        ruleId: "rent",
        originalDate: "2027-01-05",
        date: "2027-01-05",
        categoryId: "housing",
        type: "expense",
        amountCents: 150_000,
        description: "Rent",
      },
    ]);
  });

  it("orders the occurrences of several rules by date, then by rule", () => {
    const occurrences = expandOccurrences(
      [
        rule("salary", { type: "income", dueDay: 30 }),
        rule("b-gym", { dueDay: 5 }),
        rule("a-rent", { dueDay: 5 }),
        rule("weekly", { frequency: "weekly", dueDay: 3, startDate: "2026-12-01" }),
      ],
      "2026-12-01",
      "2026-12-31",
    );

    expect(occurrences.map((item) => `${item.date} ${item.ruleId}`)).toEqual([
      "2026-12-02 weekly",
      "2026-12-05 a-rent",
      "2026-12-05 b-gym",
      "2026-12-09 weekly",
      "2026-12-16 weekly",
      "2026-12-23 weekly",
      "2026-12-30 salary",
      "2026-12-30 weekly",
    ]);
  });

  it("respects the end of a rule and leaves its earlier occurrences", () => {
    const ended = rule("rent", { endDate: "2026-12-04" });

    expect(expandOccurrences([ended], "2026-11-01", "2026-12-31").map((i) => i.date)).toEqual([
      "2026-11-05",
    ]);
  });

  it("is the same on every run: expanding twice gives the same occurrences", () => {
    const rules = [rule("rent"), rule("salary", { type: "income", dueDay: 30 })];

    expect(expandOccurrences(rules, "2026-12-01", "2027-02-28")).toEqual(
      expandOccurrences(rules, "2026-12-01", "2027-02-28"),
    );
  });

  it("gives nothing without rules or for a backwards window", () => {
    expect(expandOccurrences([], "2026-12-01", "2026-12-31")).toEqual([]);
    expect(expandOccurrences([rule("rent")], "2026-12-31", "2026-12-01")).toEqual([]);
  });
});
