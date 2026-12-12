import {
  createRecurringRuleRequestSchema,
  updateRecurringRuleRequestSchema,
} from "@clearpocket/shared";
import type { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { assertCategoryUsable } from "../categories/categories.service";

const publicRule = {
  id: true,
  categoryId: true,
  type: true,
  amountCents: true,
  description: true,
  frequency: true,
  dueDay: true,
  startDate: true,
  endDate: true,
} satisfies Prisma.RecurringRuleSelect;

type Row = Prisma.RecurringRuleGetPayload<{ select: typeof publicRule }>;

// Calendar dates cross the database as midnight UTC and leave the API as `YYYY-MM-DD`.
const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);
const toResponse = (row: Row) => ({
  ...row,
  startDate: toIso(row.startDate),
  endDate: row.endDate && toIso(row.endDate),
});

const notFound = () => new AppError(404, "NOT_FOUND", "Resource not found");

const findOwn = async (db: Database, userId: string, id: string) => {
  const row = await db.recurringRule.findFirst({ where: { id, userId }, select: publicRule });
  if (!row) throw notFound();
  return row;
};

export const listRecurringRules = async (db: Database, userId: string) => {
  const rows = await db.recurringRule.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: publicRule,
  });
  return { items: rows.map(toResponse) };
};

export const createRecurringRule = async (db: Database, userId: string, input: unknown) => {
  const { startDate, endDate, ...fields } = createRecurringRuleRequestSchema.parse(input);
  await assertCategoryUsable(db, userId, fields.categoryId);

  const row = await db.recurringRule.create({
    data: {
      ...fields,
      userId,
      startDate: toDate(startDate),
      endDate: endDate && toDate(endDate),
    },
    select: publicRule,
  });
  return toResponse(row);
};

export const updateRecurringRule = async (
  db: Database,
  userId: string,
  id: string,
  input: unknown,
) => {
  const changes = updateRecurringRuleRequestSchema.parse(input);
  const { id: ruleId, ...current } = toResponse(await findOwn(db, userId, id));

  // The rules that join fields (weekday range, end after start) apply to the result.
  const { startDate, endDate, ...next } = createRecurringRuleRequestSchema.parse({
    ...current,
    ...changes,
  });

  // Keeping a category that was archived later is fine; moving into one is not.
  if (changes.categoryId && changes.categoryId !== current.categoryId) {
    await assertCategoryUsable(db, userId, changes.categoryId);
  }

  const row = await db.recurringRule.update({
    where: { id: ruleId, userId },
    data: { ...next, startDate: toDate(startDate), endDate: endDate && toDate(endDate) },
    select: publicRule,
  });
  return toResponse(row);
};

export const deleteRecurringRule = async (db: Database, userId: string, id: string) => {
  // The transactions the rule generated stay: the database clears their link.
  const { count } = await db.recurringRule.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound();
};
