import { INSIGHT_THRESHOLDS, type Insight, type InsightTransaction } from "@clearpocket/shared";
import { addDays, daysBetween, endOfMonth } from "./calendar";

export interface Period {
  /** Both ends are included. */
  from: string;
  to: string;
}

export interface Expense extends InsightTransaction {
  categoryId: string;
}

interface Input {
  period: Period;
  previous: Period;
  /** Posted expenses; those outside both periods are ignored. */
  expenses: readonly Expense[];
}

/**
 * A period inside one month that starts on the 1st is compared with the same days of the month
 * before, a whole month with the whole month. Any other one, with as many days just before it.
 */
export const previousPeriod = ({ from, to }: Period): Period => {
  if (from.endsWith("-01") && from.slice(0, 7) === to.slice(0, 7)) {
    const lastDay = endOfMonth(from, -1);
    const sameDay = `${lastDay.slice(0, 7)}-${to.slice(8)}`;
    const isWholeMonth = to === endOfMonth(from);
    return {
      from: `${lastDay.slice(0, 7)}-01`,
      to: isWholeMonth || sameDay > lastDay ? lastDay : sameDay,
    };
  }
  const end = addDays(from, -1);
  return { from: addDays(end, -daysBetween(from, to)), to: end };
};

const sum = (expenses: readonly Expense[]) =>
  expenses.reduce((total, { amountCents }) => total + amountCents, 0);

const within = (expenses: readonly Expense[], { from, to }: Period) =>
  expenses.filter(({ date }) => date >= from && date <= to);

/** Above both thresholds. Multiplied out, so no fraction is ever rounded. */
const isRelevant = (increaseCents: number, previousCents: number) =>
  increaseCents > INSIGHT_THRESHOLDS.minIncreaseCents &&
  increaseCents * 100 > previousCents * INSIGHT_THRESHOLDS.minIncreasePercent;

/** Categories that grew enough to matter, the largest increase first. Business rule: spec §8.3. */
export const compareSpending = ({ period, previous, expenses }: Input): Insight[] => {
  const before = within(expenses, previous);
  const byCategory = new Map<string, Expense[]>();
  for (const item of within(expenses, period)) {
    const own = byCategory.get(item.categoryId) ?? [];
    byCategory.set(item.categoryId, [...own, item]);
  }

  return [...byCategory]
    .flatMap(([categoryId, own]): Insight[] => {
      const currentCents = sum(own);
      const previousCents = sum(before.filter((item) => item.categoryId === categoryId));
      const increaseCents = currentCents - previousCents;
      if (!isRelevant(increaseCents, previousCents)) return [];

      const topTransactions = [...own]
        .sort(
          (a, b) =>
            b.amountCents - a.amountCents ||
            b.date.localeCompare(a.date) ||
            a.id.localeCompare(b.id),
        )
        .slice(0, INSIGHT_THRESHOLDS.topTransactions)
        .map(({ id, date, amountCents, description }) => ({ id, date, amountCents, description }));

      return [
        {
          code: previousCents ? "SPENDING_INCREASED" : "NEW_SPENDING",
          params: {
            categoryId,
            currentCents,
            previousCents,
            increaseCents,
            percent: previousCents ? Math.round((increaseCents * 100) / previousCents) : null,
            topTransactions,
          },
        },
      ];
    })
    .sort(
      (a, b) =>
        b.params.increaseCents - a.params.increaseCents ||
        a.params.categoryId.localeCompare(b.params.categoryId),
    );
};
