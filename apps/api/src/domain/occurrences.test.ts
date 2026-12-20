import { describe, expect, it } from "vitest";
import { expandOccurrences, type OccurrenceException, type OccurrenceRule } from "./occurrences";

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
        edited: false,
        skipped: false,
      },
      {
        ruleId: "rent",
        originalDate: "2027-01-05",
        date: "2027-01-05",
        categoryId: "housing",
        type: "expense",
        amountCents: 150_000,
        description: "Rent",
        edited: false,
        skipped: false,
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

const exception = (originalDate: string, changes: Partial<OccurrenceException> = {}) => ({
  ruleId: "rent",
  originalDate,
  skipped: false,
  amountCents: null,
  date: null,
  ...changes,
});

const expand = (
  exceptions: OccurrenceException[],
  from = "2026-12-01",
  to = "2027-02-28",
  options?: { includeSkipped?: boolean },
) => expandOccurrences([rule("rent")], from, to, exceptions, options);

describe("exceptions to a single occurrence", () => {
  it("change the amount of that occurrence only, and keep its original date", () => {
    const items = expand([exception("2027-01-05", { amountCents: 99_900 })]);

    expect(items.map((i) => [i.originalDate, i.date, i.amountCents, i.edited])).toEqual([
      ["2026-12-05", "2026-12-05", 150_000, false],
      ["2027-01-05", "2027-01-05", 99_900, true],
      ["2027-02-05", "2027-02-05", 150_000, false],
    ]);
  });

  it("move that occurrence to another date, in order, keeping the original date", () => {
    const items = expand([exception("2026-12-05", { date: "2027-01-20" })]);

    expect(items.map((i) => [i.originalDate, i.date])).toEqual([
      ["2027-01-05", "2027-01-05"],
      ["2026-12-05", "2027-01-20"],
      ["2027-02-05", "2027-02-05"],
    ]);
  });

  it("show an occurrence moved into the window from outside it, and hide one moved out", () => {
    const movedIn = expand(
      [exception("2026-11-05", { date: "2026-12-02" })],
      "2026-12-01",
      "2026-12-31",
    );
    expect(movedIn.map((i) => [i.originalDate, i.date])).toEqual([
      ["2026-11-05", "2026-12-02"],
      ["2026-12-05", "2026-12-05"],
    ]);

    const movedOut = expand(
      [exception("2026-12-05", { date: "2027-03-01" })],
      "2026-12-01",
      "2026-12-31",
    );
    expect(movedOut).toEqual([]);
  });

  it("skip that occurrence, which is left out unless asked for", () => {
    const skip = exception("2027-01-05", { skipped: true });

    expect(expand([skip]).map((i) => i.originalDate)).toEqual(["2026-12-05", "2027-02-05"]);
    const all = expand([skip], undefined, undefined, { includeSkipped: true });
    expect(all.map((i) => [i.originalDate, i.skipped])).toEqual([
      ["2026-12-05", false],
      ["2027-01-05", true],
      ["2027-02-05", false],
    ]);
  });

  it("leave the other occurrences and other rules untouched", () => {
    const items = expandOccurrences(
      [rule("rent"), rule("gym", { amountCents: 9_000 })],
      "2026-12-01",
      "2026-12-31",
      [exception("2026-12-05", { skipped: true })],
    );

    expect(items.map((i) => i.ruleId)).toEqual(["gym"]);
    expect(items[0]?.amountCents).toBe(9_000);
  });

  it("are ignored when the rule no longer schedules that date", () => {
    // The rule is due on the 5th; an exception for the 6th is left over from an older due day.
    const items = expand([exception("2027-01-06", { amountCents: 1 })]);

    expect(items.map((i) => i.originalDate)).toEqual(["2026-12-05", "2027-01-05", "2027-02-05"]);
    expect(items.every((i) => !i.edited)).toBe(true);
  });

  it("are ignored after the end of the rule", () => {
    const ended = rule("rent", { endDate: "2026-12-31" });

    expect(
      expandOccurrences([ended], "2027-01-01", "2027-02-28", [
        exception("2027-01-05", { date: "2027-01-10" }),
      ]),
    ).toEqual([]);
  });
});

describe("posted occurrences", () => {
  const posted = [{ ruleId: "rent", originalDate: "2026-12-05" }];

  it("are no longer planned, even when skipped ones are asked for", () => {
    const items = expandOccurrences([rule("rent")], "2026-12-01", "2027-01-31", [], {
      includeSkipped: true,
      posted,
    });

    expect(items.map((i) => i.originalDate)).toEqual(["2027-01-05"]);
  });

  it("are found by their scheduled date, not by the date they were moved to", () => {
    const moved = {
      ruleId: "rent",
      originalDate: "2026-12-05",
      skipped: false,
      amountCents: null,
      date: "2026-12-20",
    };

    expect(
      expandOccurrences([rule("rent")], "2026-12-10", "2026-12-31", [moved], { posted }),
    ).toEqual([]);
  });

  it("leave the same date of other rules alone", () => {
    const items = expandOccurrences([rule("rent"), rule("gym")], "2026-12-01", "2026-12-31", [], {
      posted,
    });

    expect(items.map((i) => i.ruleId)).toEqual(["gym"]);
  });
});
