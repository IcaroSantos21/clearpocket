import type { PostedOccurrence } from "../../domain/occurrences";
import type { Database } from "../../lib/prisma";

/** The occurrences the user has already posted, which are no longer planned. */
export const findPosted = (db: Database, userId: string) =>
  db.transaction.findMany({
    where: { userId, recurringRuleId: { not: null }, originalDate: { not: null } },
    select: { recurringRuleId: true, originalDate: true },
  });

export const toPosted = (rows: Awaited<ReturnType<typeof findPosted>>): PostedOccurrence[] =>
  rows.flatMap(({ recurringRuleId, originalDate }) =>
    recurringRuleId && originalDate
      ? [{ ruleId: recurringRuleId, originalDate: originalDate.toISOString().slice(0, 10) }]
      : [],
  );
