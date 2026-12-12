import { ALERT_THRESHOLDS } from "@clearpocket/shared";

export interface BudgetLimit {
  categoryId: string;
  limitCents: number;
}

export interface ConsumptionTransaction {
  categoryId: string;
  type: "income" | "expense";
  status: "planned" | "posted";
  amountCents: number;
  /** `YYYY-MM-DD`. */
  date: string;
}

/**
 * `none`: no budget. `ok`: below 80%. `nearLimit`: from 80% up to and including 100%.
 * `exceeded`: above 100%.
 */
export type BudgetState = "none" | "ok" | "nearLimit" | "exceeded";

export interface BudgetConsumption {
  categoryId: string;
  limitCents: number | null;
  spentCents: number;
  /** Negative when the budget is exceeded. `null` without a budget. */
  remainingCents: number | null;
  /** Whole percent, rounded down and not capped at 100. `null` without a budget. */
  percent: number | null;
  state: BudgetState;
}

interface Input {
  /** `YYYY-MM`. */
  month: string;
  /** One row is returned for each, in this order. */
  categoryIds: readonly string[];
  limits: readonly BudgetLimit[];
  transactions: readonly ConsumptionTransaction[];
}

const stateOf = (spentCents: number, limitCents: number): BudgetState => {
  if (spentCents * 100 > limitCents * ALERT_THRESHOLDS.budgetExceededPercent) return "exceeded";
  if (spentCents * 100 >= limitCents * ALERT_THRESHOLDS.budgetNearLimitPercent) return "nearLimit";
  return "ok";
};

/** Business rule: spec §8.4 and BUD-02. Only posted expenses dated in the month are spent. */
export const calculateBudgetConsumption = ({
  month,
  categoryIds,
  limits,
  transactions,
}: Input): BudgetConsumption[] => {
  const spent = new Map<string, number>();
  for (const { categoryId, type, status, amountCents, date } of transactions) {
    if (type !== "expense" || status !== "posted" || date.slice(0, 7) !== month) continue;
    spent.set(categoryId, (spent.get(categoryId) ?? 0) + amountCents);
  }
  const limitOf = new Map(limits.map((budget) => [budget.categoryId, budget.limitCents]));

  return categoryIds.map((categoryId) => {
    const spentCents = spent.get(categoryId) ?? 0;
    const limitCents = limitOf.get(categoryId);
    if (limitCents === undefined) {
      return {
        categoryId,
        limitCents: null,
        spentCents,
        remainingCents: null,
        percent: null,
        state: "none",
      };
    }
    return {
      categoryId,
      limitCents,
      spentCents,
      remainingCents: limitCents - spentCents,
      percent: Math.floor((spentCents * 100) / limitCents),
      state: stateOf(spentCents, limitCents),
    };
  });
};
