import { describe, expect, it } from "vitest";
import { recurrenceDates, type RecurrenceRule } from "./recurrence-dates";

const monthly = (dueDay: number, startDate = "2026-01-01", endDate: string | null = null) =>
  ({ frequency: "monthly", dueDay, startDate, endDate }) satisfies RecurrenceRule;
const weekly = (dueDay: number, startDate = "2026-12-01", endDate: string | null = null) =>
  ({ frequency: "weekly", dueDay, startDate, endDate }) satisfies RecurrenceRule;
const yearly = (dueDay: number, startDate: string, endDate: string | null = null) =>
  ({ frequency: "yearly", dueDay, startDate, endDate }) satisfies RecurrenceRule;

describe("monthly recurrence", () => {
  it("falls on the due day of each month in the window", () => {
    expect(recurrenceDates(monthly(5), "2026-01-01", "2026-03-31")).toEqual([
      "2026-01-05",
      "2026-02-05",
      "2026-03-05",
    ]);
  });

  it("moves day 31 to the last day of shorter months", () => {
    expect(recurrenceDates(monthly(31), "2026-01-01", "2026-06-30")).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
      "2026-05-31",
      "2026-06-30",
    ]);
  });

  it("uses February 29 in a leap year and 28 otherwise, for days 29 to 31", () => {
    expect(recurrenceDates(monthly(29), "2028-02-01", "2028-02-29")).toEqual(["2028-02-29"]);
    expect(recurrenceDates(monthly(30), "2028-02-01", "2028-02-29")).toEqual(["2028-02-29"]);
    expect(recurrenceDates(monthly(29), "2027-02-01", "2027-02-28")).toEqual(["2027-02-28"]);
    // 1900 is not a leap year, 2000 is.
    expect(recurrenceDates(monthly(31, "1900-01-01"), "1900-02-01", "1900-02-28")).toEqual([
      "1900-02-28",
    ]);
    expect(recurrenceDates(monthly(31, "2000-01-01"), "2000-02-01", "2000-02-29")).toEqual([
      "2000-02-29",
    ]);
  });

  it("does not shift a due date that falls on a weekend", () => {
    // 2026-12-05 is a Saturday and 2026-12-06 a Sunday.
    expect(recurrenceDates(monthly(5), "2026-12-01", "2026-12-31")).toEqual(["2026-12-05"]);
    expect(recurrenceDates(monthly(6), "2026-12-01", "2026-12-31")).toEqual(["2026-12-06"]);
  });

  it("crosses the year boundary", () => {
    expect(recurrenceDates(monthly(15), "2026-12-01", "2027-01-31")).toEqual([
      "2026-12-15",
      "2027-01-15",
    ]);
  });

  it("includes both ends of the window", () => {
    expect(recurrenceDates(monthly(10), "2026-12-10", "2027-01-10")).toEqual([
      "2026-12-10",
      "2027-01-10",
    ]);
    expect(recurrenceDates(monthly(10), "2026-12-11", "2027-01-09")).toEqual([]);
  });

  it("starts on the startDate when it is a due date and after it otherwise", () => {
    expect(recurrenceDates(monthly(20, "2026-03-20"), "2026-01-01", "2026-04-30")).toEqual([
      "2026-03-20",
      "2026-04-20",
    ]);
    // Started on the 20th with due day 15: the first one is next month.
    expect(recurrenceDates(monthly(15, "2026-03-20"), "2026-01-01", "2026-04-30")).toEqual([
      "2026-04-15",
    ]);
  });

  it("stops on the endDate, which is included", () => {
    expect(
      recurrenceDates(monthly(15, "2026-01-01", "2026-03-15"), "2026-01-01", "2026-12-31"),
    ).toEqual(["2026-01-15", "2026-02-15", "2026-03-15"]);
    expect(
      recurrenceDates(monthly(15, "2026-01-01", "2026-03-14"), "2026-03-01", "2026-12-31"),
    ).toEqual([]);
  });

  it("gives nothing for a window before the start, an empty window or a backwards one", () => {
    expect(recurrenceDates(monthly(15, "2026-06-01"), "2026-01-01", "2026-05-31")).toEqual([]);
    expect(recurrenceDates(monthly(15), "2026-12-16", "2026-12-31")).toEqual([]);
    expect(recurrenceDates(monthly(15), "2026-12-31", "2026-12-01")).toEqual([]);
  });

  it("works over a window of many years", () => {
    expect(recurrenceDates(monthly(1), "2026-01-01", "2035-12-31")).toHaveLength(120);
  });
});

describe("weekly recurrence", () => {
  // 2026-12-01 is a Tuesday. Due day 1 is Monday and 7 is Sunday.
  it("falls on the weekday of the due day", () => {
    expect(recurrenceDates(weekly(1), "2026-12-01", "2026-12-31")).toEqual([
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(recurrenceDates(weekly(7), "2026-12-01", "2026-12-20")).toEqual([
      "2026-12-06",
      "2026-12-13",
      "2026-12-20",
    ]);
  });

  it("includes the startDate when it already is that weekday", () => {
    expect(recurrenceDates(weekly(2, "2026-12-01"), "2026-12-01", "2026-12-15")).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
    ]);
  });

  it("keeps the weekday across months and years", () => {
    expect(recurrenceDates(weekly(4, "2026-12-01"), "2026-12-25", "2027-01-08")).toEqual([
      "2026-12-31",
      "2027-01-07",
    ]);
  });

  it("respects the window, the start and the end", () => {
    expect(recurrenceDates(weekly(1, "2026-12-14"), "2026-12-01", "2026-12-31")).toEqual([
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(
      recurrenceDates(weekly(1, "2026-12-01", "2026-12-14"), "2026-12-01", "2026-12-31"),
    ).toEqual(["2026-12-07", "2026-12-14"]);
    expect(recurrenceDates(weekly(1), "2026-12-08", "2026-12-13")).toEqual([]);
  });
});

describe("yearly recurrence", () => {
  it("falls once a year, in the month of the startDate", () => {
    expect(recurrenceDates(yearly(15, "2026-03-15"), "2026-01-01", "2028-12-31")).toEqual([
      "2026-03-15",
      "2027-03-15",
      "2028-03-15",
    ]);
  });

  it("starts the next year when the due day of the first year has passed", () => {
    expect(recurrenceDates(yearly(15, "2026-03-20"), "2026-01-01", "2027-12-31")).toEqual([
      "2027-03-15",
    ]);
  });

  it("moves February 29 to the 28th in years without it", () => {
    expect(recurrenceDates(yearly(29, "2024-02-29"), "2024-01-01", "2028-12-31")).toEqual([
      "2024-02-29",
      "2025-02-28",
      "2026-02-28",
      "2027-02-28",
      "2028-02-29",
    ]);
  });

  it("moves day 31 to the last day of a 30-day month", () => {
    expect(recurrenceDates(yearly(31, "2026-04-01"), "2026-01-01", "2027-12-31")).toEqual([
      "2026-04-30",
      "2027-04-30",
    ]);
  });

  it("respects the window and the endDate", () => {
    expect(
      recurrenceDates(yearly(15, "2026-03-15", "2027-03-14"), "2026-04-01", "2030-12-31"),
    ).toEqual([]);
    expect(
      recurrenceDates(yearly(15, "2026-03-15", "2027-03-15"), "2026-04-01", "2030-12-31"),
    ).toEqual(["2027-03-15"]);
  });
});
