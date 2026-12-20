import { describe, expect, it } from "vitest";
import type { PlannedBill } from "./alerts";
import { listUpcomingBills } from "./upcoming-bills";

const bill = (date: string, changes: Partial<PlannedBill> = {}): PlannedBill => ({
  type: "expense",
  amountCents: 1_000,
  date,
  categoryId: "home",
  description: "Rent",
  ruleId: null,
  originalDate: null,
  transactionId: date,
  ...changes,
});

const today = "2026-12-10";
const dates = (planned: PlannedBill[]) => listUpcomingBills(today, planned).map((b) => b.date);

describe("listUpcomingBills (DSH-03)", () => {
  it("orders by due date, overdue first, with the days to each", () => {
    const result = listUpcomingBills(today, [bill("2026-12-20"), bill("2026-12-08")]);

    expect(result.map(({ date, days }) => [date, days])).toEqual([
      ["2026-12-08", -2],
      ["2026-12-20", 10],
    ]);
  });

  it("looks 30 days ahead", () => {
    expect(dates([bill("2027-01-09"), bill("2027-01-10")])).toEqual(["2027-01-09"]);
  });

  it("leaves income out", () => {
    expect(dates([bill("2026-12-20", { type: "income" })])).toEqual([]);
  });

  it("shows at most ten", () => {
    const planned = Array.from({ length: 12 }, (_, i) => bill(`2026-12-${11 + i}`));

    expect(dates(planned)).toHaveLength(10);
  });
});
