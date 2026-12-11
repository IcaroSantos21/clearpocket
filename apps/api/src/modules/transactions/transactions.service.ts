import {
  createTransactionRequestSchema,
  listTransactionsQuerySchema,
  updateTransactionRequestSchema,
} from "@clearpocket/shared";
import type { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { visibleTo } from "../categories/categories.service";

const publicTransaction = {
  id: true,
  categoryId: true,
  type: true,
  status: true,
  amountCents: true,
  date: true,
  description: true,
  recurringRuleId: true,
} satisfies Prisma.TransactionSelect;

type Row = Prisma.TransactionGetPayload<{ select: typeof publicTransaction }>;

// Calendar dates cross the database as midnight UTC and leave the API as `YYYY-MM-DD`.
const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
const toResponse = (row: Row) => ({ ...row, date: row.date.toISOString().slice(0, 10) });

const notFound = () => new AppError(404, "NOT_FOUND", "Resource not found");

const assertCategoryUsable = async (db: Database, userId: string, categoryId: string) => {
  const category = await db.category.findFirst({
    where: { id: categoryId, ...visibleTo(userId) },
    select: { archivedAt: true },
  });

  if (!category) throw notFound();
  if (category.archivedAt) throw new AppError(409, "CONFLICT", "Category is archived");
};

const findOwn = async (db: Database, userId: string, id: string) => {
  const row = await db.transaction.findFirst({
    where: { id, userId },
    select: publicTransaction,
  });
  if (!row) throw notFound();
  return row;
};

export const listTransactions = async (db: Database, userId: string, query: unknown) => {
  const { from, to, categoryId, type, status, page, pageSize } =
    listTransactionsQuerySchema.parse(query);
  const where: Prisma.TransactionWhereInput = {
    userId,
    categoryId,
    type,
    status,
    date: { gte: from && toDate(from), lte: to && toDate(to) },
  };

  // One snapshot, so the total agrees with the page.
  const [rows, total] = await db.$transaction(
    [
      db.transaction.findMany({
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: publicTransaction,
      }),
      db.transaction.count({ where }),
    ],
    { isolationLevel: "RepeatableRead" },
  );

  return { items: rows.map(toResponse), page, pageSize, total };
};

export const getTransaction = async (db: Database, userId: string, id: string) =>
  toResponse(await findOwn(db, userId, id));

export const createTransaction = async (db: Database, userId: string, input: unknown) => {
  const { date, ...fields } = createTransactionRequestSchema.parse(input);
  await assertCategoryUsable(db, userId, fields.categoryId);

  const row = await db.transaction.create({
    data: { ...fields, date: toDate(date), userId },
    select: publicTransaction,
  });
  return toResponse(row);
};

export const updateTransaction = async (
  db: Database,
  userId: string,
  id: string,
  input: unknown,
) => {
  const { date, ...changes } = updateTransactionRequestSchema.parse(input);
  const current = await findOwn(db, userId, id);

  // Keeping a category that was archived later is fine; moving into one is not.
  if (changes.categoryId && changes.categoryId !== current.categoryId) {
    await assertCategoryUsable(db, userId, changes.categoryId);
  }

  const row = await db.transaction.update({
    where: { id, userId },
    data: { ...changes, date: date === undefined ? undefined : toDate(date) },
    select: publicTransaction,
  });
  return toResponse(row);
};

export const deleteTransaction = async (db: Database, userId: string, id: string) => {
  const { count } = await db.transaction.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound();
};
