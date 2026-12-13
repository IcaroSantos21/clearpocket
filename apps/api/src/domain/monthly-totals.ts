import type { CategorySpending, MonthTotals } from "@clearpocket/shared";
import { endOfMonth } from "./calendar";

interface DatedEntry {
  type: "income" | "expense";
  /** `YYYY-MM-DD`. */
  date: string;
  amountCents: number;
}

/** Income and expenses of the `count` months ending with the month of `today`, oldest first. */
export const monthlyTotals = (
  today: string,
  count: number,
  entries: readonly DatedEntry[],
): MonthTotals[] => {
  const rows = Array.from({ length: count }, (_, index) => ({
    month: endOfMonth(today, index - count + 1).slice(0, 7),
    incomeCents: 0,
    expensesCents: 0,
  }));
  const byMonth = new Map(rows.map((row) => [row.month, row]));

  for (const { type, date, amountCents } of entries) {
    const row = byMonth.get(date.slice(0, 7));
    if (!row) continue;
    if (type === "income") row.incomeCents += amountCents;
    else row.expensesCents += amountCents;
  }
  return rows;
};

/** What was spent in each category, the largest first. */
export const spendingByCategory = (
  expenses: readonly { categoryId: string; amountCents: number }[],
): CategorySpending[] => {
  const spent = new Map<string, number>();
  for (const { categoryId, amountCents } of expenses) {
    spent.set(categoryId, (spent.get(categoryId) ?? 0) + amountCents);
  }
  return [...spent]
    .map(([categoryId, spentCents]) => ({ categoryId, spentCents }))
    .sort((a, b) => b.spentCents - a.spentCents || a.categoryId.localeCompare(b.categoryId));
};
