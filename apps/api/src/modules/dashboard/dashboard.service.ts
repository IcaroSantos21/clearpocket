import { dashboardQuerySchema, type DashboardSummary } from "@clearpocket/shared";
import { addDays, endOfMonth } from "../../domain/calendar";
import { monthlyTotals, spendingByCategory } from "../../domain/monthly-totals";
import { calculateSafeToSpend } from "../../domain/safe-to-spend";
import { listUpcomingBills } from "../../domain/upcoming-bills";
import type { Database } from "../../lib/prisma";
import { loadFinances, toDate, toIso } from "./finances";

/** Months shown in the income and expenses chart, this one included. */
const CHART_MONTHS = 6;

export const todayOf = (query: unknown) =>
  dashboardQuerySchema.parse(query).today ?? new Date().toISOString().slice(0, 10);

export const getSummary = async (
  db: Database,
  userId: string,
  query: unknown,
): Promise<DashboardSummary> => {
  const today = todayOf(query);
  const month = today.slice(0, 7);
  const [{ balanceCents, planned }, posted] = await Promise.all([
    loadFinances(db, userId, today),
    // Grouped by the database, so the rows are bounded by days and categories, not transactions.
    db.transaction.groupBy({
      by: ["date", "type", "categoryId"],
      where: {
        userId,
        status: "posted",
        date: {
          gte: toDate(`${endOfMonth(today, 1 - CHART_MONTHS).slice(0, 7)}-01`),
          lt: toDate(addDays(endOfMonth(today), 1)),
        },
      },
      _sum: { amountCents: true },
    }),
  ]);

  const entries = posted.map(({ date, type, categoryId, _sum }) => ({
    date: toIso(date),
    type,
    categoryId,
    amountCents: _sum.amountCents ?? 0,
  }));
  const months = monthlyTotals(today, CHART_MONTHS, entries);
  const current = months[months.length - 1];

  return {
    today,
    month,
    balanceCents,
    incomeCents: current?.incomeCents ?? 0,
    expensesCents: current?.expensesCents ?? 0,
    upcomingBills: listUpcomingBills(today, planned),
    months,
    categories: spendingByCategory(
      entries.filter((entry) => entry.type === "expense" && entry.date.startsWith(month)),
    ),
  };
};

export const getSafeToSpend = async (db: Database, userId: string, query: unknown) => {
  const today = todayOf(query);
  const { balanceCents, planned } = await loadFinances(db, userId, today);
  return calculateSafeToSpend({ today, balanceCents, planned });
};
