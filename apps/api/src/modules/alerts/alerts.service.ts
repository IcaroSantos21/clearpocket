import { generateAlerts } from "../../domain/alerts";
import { addDays, endOfMonth } from "../../domain/calendar";
import { calculateBudgetConsumption } from "../../domain/budget-consumption";
import type { Database } from "../../lib/prisma";
import { todayOf } from "../dashboard/dashboard.service";
import { loadFinances, toDate, toIso } from "../dashboard/finances";

export const listAlerts = async (db: Database, userId: string, query: unknown) => {
  const today = todayOf(query);
  const month = today.slice(0, 7);
  const [{ balanceCents, planned }, limits, expenses] = await Promise.all([
    loadFinances(db, userId, today),
    db.budget.findMany({
      where: { userId, month },
      orderBy: { categoryId: "asc" },
      select: { categoryId: true, limitCents: true },
    }),
    db.transaction.findMany({
      where: {
        userId,
        type: "expense",
        status: "posted",
        date: { gte: toDate(`${month}-01`), lt: toDate(addDays(endOfMonth(today), 1)) },
      },
      select: { categoryId: true, type: true, status: true, amountCents: true, date: true },
    }),
  ]);

  const budgets = calculateBudgetConsumption({
    month,
    categoryIds: limits.map(({ categoryId }) => categoryId),
    limits,
    transactions: expenses.map((row) => ({ ...row, date: toIso(row.date) })),
  });

  return { items: generateAlerts({ today, balanceCents, planned, budgets }) };
};
