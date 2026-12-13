import { dashboardQuerySchema, type DashboardSummary } from "@clearpocket/shared";
import { addDays, endOfMonth } from "../../domain/calendar";
import { calculateSafeToSpend } from "../../domain/safe-to-spend";
import { listUpcomingBills } from "../../domain/upcoming-bills";
import type { Database } from "../../lib/prisma";
import { loadFinances, toDate } from "./finances";

export const todayOf = (query: unknown) =>
  dashboardQuerySchema.parse(query).today ?? new Date().toISOString().slice(0, 10);

export const getSummary = async (
  db: Database,
  userId: string,
  query: unknown,
): Promise<DashboardSummary> => {
  const today = todayOf(query);
  const month = today.slice(0, 7);
  const [{ balanceCents, planned }, totals] = await Promise.all([
    loadFinances(db, userId, today),
    db.transaction.groupBy({
      by: ["type"],
      where: {
        userId,
        status: "posted",
        date: { gte: toDate(`${month}-01`), lt: toDate(addDays(endOfMonth(today), 1)) },
      },
      _sum: { amountCents: true },
    }),
  ]);
  const totalOf = (type: "income" | "expense") =>
    totals.find((row) => row.type === type)?._sum.amountCents ?? 0;

  return {
    today,
    month,
    balanceCents,
    incomeCents: totalOf("income"),
    expensesCents: totalOf("expense"),
    upcomingBills: listUpcomingBills(today, planned),
  };
};

export const getSafeToSpend = async (db: Database, userId: string, query: unknown) => {
  const today = todayOf(query);
  const { balanceCents, planned } = await loadFinances(db, userId, today);
  return calculateSafeToSpend({ today, balanceCents, planned });
};
