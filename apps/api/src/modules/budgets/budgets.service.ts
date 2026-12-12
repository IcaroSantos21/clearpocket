import {
  budgetParamsSchema,
  listBudgetsQuerySchema,
  setBudgetRequestSchema,
} from "@clearpocket/shared";
import { calculateBudgetConsumption } from "../../domain/budget-consumption";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { visibleTo } from "../categories/categories.service";

const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);

/** First day of the month and of the next one, as `YYYY-MM-DD`. */
const monthBounds = (month: string) => {
  const [year, number] = month.split("-").map(Number) as [number, number];
  const next = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, "0")}`;
  return { start: toDate(`${month}-01`), end: toDate(`${next}-01`) };
};

const toResponse = (row: { month: string; limitCents: number; categoryId: string }) => ({
  categoryId: row.categoryId,
  month: row.month,
  limitCents: row.limitCents,
});

/**
 * One row per category the user can budget: the active ones (except the income category), plus
 * archived ones that still have a budget or spending in the month.
 */
export const listBudgets = async (db: Database, userId: string, query: unknown) => {
  const { month } = listBudgetsQuerySchema.parse(query);
  const { start, end } = monthBounds(month);

  const [categories, limits, expenses] = await Promise.all([
    db.category.findMany({
      where: visibleTo(userId),
      orderBy: [{ name: { sort: "asc", nulls: "first" } }, { id: "asc" }],
      select: { id: true, key: true, name: true, archivedAt: true },
    }),
    db.budget.findMany({
      where: { userId, month },
      select: { categoryId: true, limitCents: true },
    }),
    db.transaction.findMany({
      where: { userId, type: "expense", status: "posted", date: { gte: start, lt: end } },
      select: { categoryId: true, type: true, status: true, amountCents: true, date: true },
    }),
  ]);

  const consumption = calculateBudgetConsumption({
    month,
    categoryIds: categories.map(({ id }) => id),
    limits,
    transactions: expenses.map((row) => ({ ...row, date: row.date.toISOString().slice(0, 10) })),
  });

  const byId = new Map(categories.map((category) => [category.id, category]));
  const items = consumption.flatMap((row) => {
    const category = byId.get(row.categoryId);
    if (!category) return [];
    const isUsed = row.limitCents !== null || row.spentCents > 0;
    if (category.key === "INCOME" ? !isUsed : category.archivedAt && !isUsed) return [];
    return [{ ...row, category }];
  });

  return { month, items };
};

export const setBudget = async (db: Database, userId: string, params: unknown, input: unknown) => {
  const { categoryId, month } = budgetParamsSchema.parse(params);
  const { limitCents } = setBudgetRequestSchema.parse(input);

  const category = await db.category.findFirst({
    where: { id: categoryId, ...visibleTo(userId) },
    select: { archivedAt: true },
  });
  if (!category) throw new AppError(404, "NOT_FOUND", "Resource not found");

  const existing = { userId_categoryId_month: { userId, categoryId, month } };
  // Changing a limit already set stays possible after archiving; setting a new one does not.
  if (
    category.archivedAt &&
    !(await db.budget.findUnique({ where: existing, select: { id: true } }))
  ) {
    throw new AppError(409, "CONFLICT", "Category is archived");
  }

  const row = await db.budget.upsert({
    where: existing,
    create: { userId, categoryId, month, limitCents },
    update: { limitCents },
    select: { categoryId: true, month: true, limitCents: true },
  });
  return toResponse(row);
};
