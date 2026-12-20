import type { PlannedBill } from "../../domain/alerts";
import { calculateBalance } from "../../domain/balance";
import { addDays } from "../../domain/calendar";
import { expandOccurrences } from "../../domain/occurrences";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { findPosted, toPosted } from "../recurring/posted";

export const toDate = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
export const toIso = (date: Date) => date.toISOString().slice(0, 10);

/** How far ahead recurring rules are expanded: past the next date of a yearly one. */
const EXPANSION_DAYS = 400;

/**
 * The current balance and everything planned: stored planned transactions, overdue ones included,
 * and the occurrences of the recurring rules from `today` on that are not posted yet (ADR-001).
 */
export const loadFinances = async (db: Database, userId: string, today: string) => {
  const from = toDate(today);
  // One snapshot, so a transaction being posted is not counted twice or not at all.
  const [user, totals, stored, rules, exceptions, posted] = await db.$transaction(
    [
      db.user.findUnique({ where: { id: userId }, select: { openingBalanceCents: true } }),
      db.transaction.groupBy({
        by: ["type"],
        where: { userId, status: "posted" },
        orderBy: { type: "asc" },
        _sum: { amountCents: true },
      }),
      db.transaction.findMany({
        where: { userId, status: "planned" },
        select: {
          id: true,
          categoryId: true,
          recurringRuleId: true,
          type: true,
          amountCents: true,
          date: true,
          description: true,
        },
      }),
      db.recurringRule.findMany({
        where: { userId, OR: [{ endDate: null }, { endDate: { gte: from } }] },
      }),
      db.recurrenceException.findMany({
        where: { userId, OR: [{ originalDate: { gte: from } }, { date: { gte: from } }] },
      }),
      findPosted(db, userId),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  if (!user) throw new AppError(401, "UNAUTHORIZED", "Not authenticated");

  const balanceCents = calculateBalance({
    openingBalanceCents: user.openingBalanceCents,
    transactions: totals.map(({ type, _sum }) => ({
      type,
      status: "posted",
      amountCents: _sum?.amountCents ?? 0,
    })),
  });

  const occurrences = expandOccurrences(
    rules.map((rule) => ({
      ...rule,
      startDate: toIso(rule.startDate),
      endDate: rule.endDate && toIso(rule.endDate),
    })),
    today,
    addDays(today, EXPANSION_DAYS),
    exceptions.map((exception) => ({
      ...exception,
      ruleId: exception.recurringRuleId,
      originalDate: toIso(exception.originalDate),
      date: exception.date && toIso(exception.date),
    })),
    { posted: toPosted(posted) },
  );

  const planned: PlannedBill[] = [
    ...stored.map(({ id, recurringRuleId, date, ...fields }) => ({
      ...fields,
      date: toIso(date),
      ruleId: recurringRuleId,
      originalDate: null,
      transactionId: id,
    })),
    ...occurrences.map(
      ({ ruleId, originalDate, date, type, amountCents, categoryId, description }) => ({
        type,
        amountCents,
        date,
        categoryId,
        description,
        ruleId,
        originalDate,
        transactionId: null,
      }),
    ),
  ];

  return { balanceCents, planned };
};
