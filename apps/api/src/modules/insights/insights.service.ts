import { insightsQuerySchema, type InsightsReport } from "@clearpocket/shared";
import { compareSpending, previousPeriod } from "../../domain/insights";
import type { Database } from "../../lib/prisma";
import { toDate, toIso } from "../dashboard/finances";

export const getInsights = async (
  db: Database,
  userId: string,
  query: unknown,
): Promise<InsightsReport> => {
  const period = insightsQuerySchema.parse(query);
  const previous = previousPeriod(period);
  const within = ({ from, to }: typeof period) => ({
    date: { gte: toDate(from), lte: toDate(to) },
  });

  const rows = await db.transaction.findMany({
    where: {
      userId,
      type: "expense",
      status: "posted",
      OR: [within(period), within(previous)],
    },
    select: { id: true, categoryId: true, date: true, amountCents: true, description: true },
  });

  return {
    period,
    previousPeriod: previous,
    items: compareSpending({
      period,
      previous,
      expenses: rows.map((row) => ({ ...row, date: toIso(row.date) })),
    }),
  };
};
