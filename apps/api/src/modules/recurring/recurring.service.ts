import {
  createRecurringRuleRequestSchema,
  listOccurrencesQuerySchema,
  occurrenceParamsSchema,
  postOccurrenceRequestSchema,
  updateOccurrenceRequestSchema,
  updateRecurringRuleRequestSchema,
} from "@clearpocket/shared";
import { expandOccurrences, type OccurrenceException } from "../../domain/occurrences";
import { recurrenceDates } from "../../domain/recurrence-dates";
import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { assertCategoryUsable } from "../categories/categories.service";
import {
  publicTransaction,
  toResponse as toTransactionResponse,
} from "../transactions/transaction-response";
import { findPosted, toPosted } from "./posted";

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

const toException = (row: {
  recurringRuleId: string;
  originalDate: Date;
  skipped: boolean;
  amountCents: number | null;
  date: Date | null;
}): OccurrenceException => ({
  ruleId: row.recurringRuleId,
  originalDate: toIso(row.originalDate),
  skipped: row.skipped,
  amountCents: row.amountCents,
  date: row.date && toIso(row.date),
});

const publicException = {
  recurringRuleId: true,
  originalDate: true,
  skipped: true,
  amountCents: true,
  date: true,
} satisfies Prisma.RecurrenceExceptionSelect;

/** Computed on the fly (ADR-001): nothing is generated, so asking again changes nothing. */
export const listOccurrences = async (db: Database, userId: string, query: unknown) => {
  const { from, to, includeSkipped } = listOccurrencesQuerySchema.parse(query);
  const [rules, exceptions, posted] = await Promise.all([
    db.recurringRule.findMany({
      where: {
        userId,
        startDate: { lte: toDate(to) },
        OR: [{ endDate: null }, { endDate: { gte: toDate(from) } }],
      },
      select: publicRule,
    }),
    // An occurrence can be moved into the period from a date outside it, or out of it.
    db.recurrenceException.findMany({
      where: {
        userId,
        OR: [
          { originalDate: { gte: toDate(from), lte: toDate(to) } },
          { date: { gte: toDate(from), lte: toDate(to) } },
        ],
      },
      select: publicException,
    }),
    findPosted(db, userId),
  ]);

  return {
    items: expandOccurrences(rules.map(toResponse), from, to, exceptions.map(toException), {
      includeSkipped: includeSkipped === "true",
      posted: toPosted(posted),
    }),
  };
};

const alreadyPosted = () => new AppError(409, "CONFLICT", "This occurrence is already posted");

const findOwnPosted = (db: Database, userId: string, ruleId: string, originalDate: string) =>
  db.transaction.findFirst({
    where: { userId, recurringRuleId: ruleId, originalDate: toDate(originalDate) },
    select: { id: true },
  });

/** The rule, if it is the user's and schedules that date. */
const findScheduled = async (db: Database, userId: string, params: unknown) => {
  const { id, originalDate } = occurrenceParamsSchema.parse(params);
  const rule = toResponse(await findOwn(db, userId, id));
  if (recurrenceDates(rule, originalDate, originalDate).length === 0) throw notFound();
  return { rule, originalDate };
};

export const updateOccurrence = async (
  db: Database,
  userId: string,
  params: unknown,
  input: unknown,
) => {
  const changes = updateOccurrenceRequestSchema.parse(input);
  const { rule, originalDate } = await findScheduled(db, userId, params);
  // A posted occurrence is a transaction now; it is edited there.
  if (await findOwnPosted(db, userId, rule.id, originalDate)) throw alreadyPosted();
  const key = {
    recurringRuleId_originalDate: { recurringRuleId: rule.id, originalDate: toDate(originalDate) },
  };

  const current = await db.recurrenceException.findUnique({ where: key, select: publicException });
  const next = {
    skipped: changes.skipped ?? current?.skipped ?? false,
    amountCents: changes.amountCents ?? current?.amountCents ?? null,
    date: changes.date ? toDate(changes.date) : (current?.date ?? null),
  };

  // Back to what the rule says: nothing to remember.
  const isPlain = !next.skipped && next.amountCents === null && next.date === null;
  const saved = isPlain
    ? (await db.recurrenceException.deleteMany({
        where: { ...key.recurringRuleId_originalDate, userId },
      }),
      null)
    : await db.recurrenceException.upsert({
        where: key,
        create: { userId, recurringRuleId: rule.id, originalDate: toDate(originalDate), ...next },
        update: next,
        select: publicException,
      });

  const exception = saved && toException(saved);
  const moved = exception?.date ?? originalDate;
  const [from, to] = moved < originalDate ? [moved, originalDate] : [originalDate, moved];
  const occurrence = expandOccurrences([rule], from, to, exception ? [exception] : [], {
    includeSkipped: true,
  }).find((item) => item.originalDate === originalDate);
  // The rule schedules the date, so the occurrence exists.
  if (!occurrence) throw notFound();
  return occurrence;
};

/** Forgets every edit and skip of one occurrence, so it is what the rule says again. */
export const resetOccurrence = async (db: Database, userId: string, params: unknown) => {
  const { rule, originalDate } = await findScheduled(db, userId, params);
  // Its edit must survive, or deleting the transaction would bring back the rule's values.
  if (await findOwnPosted(db, userId, rule.id, originalDate)) throw alreadyPosted();
  await db.recurrenceException.deleteMany({
    where: { userId, recurringRuleId: rule.id, originalDate: toDate(originalDate) },
  });
};

/** Records one occurrence as a posted transaction (ADR-001). */
export const postOccurrence = async (
  db: Database,
  userId: string,
  params: unknown,
  input: unknown,
) => {
  const confirmed = postOccurrenceRequestSchema.parse(input ?? {});
  const { rule, originalDate } = await findScheduled(db, userId, params);

  const exception = await db.recurrenceException.findFirst({
    where: { userId, recurringRuleId: rule.id, originalDate: toDate(originalDate) },
    select: publicException,
  });
  if (exception?.skipped) {
    throw new AppError(409, "CONFLICT", "A skipped occurrence cannot be posted");
  }

  try {
    const row = await db.transaction.create({
      data: {
        userId,
        recurringRuleId: rule.id,
        originalDate: toDate(originalDate),
        type: rule.type,
        status: "posted",
        categoryId: rule.categoryId,
        description: rule.description,
        amountCents: confirmed.amountCents ?? exception?.amountCents ?? rule.amountCents,
        date: confirmed.date ? toDate(confirmed.date) : (exception?.date ?? toDate(originalDate)),
      },
      select: publicTransaction,
    });
    return toTransactionResponse(row);
  } catch (error) {
    // The unique index decides, so two requests at once cannot both post it.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw alreadyPosted();
    }
    throw error;
  }
};
