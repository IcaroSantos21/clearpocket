import {
  ALERT_THRESHOLDS,
  type Alert,
  type AlertSeverity,
  type BillAlertParams,
} from "@clearpocket/shared";
import type { BudgetConsumption } from "./budget-consumption";
import { addDays, daysBetween, endOfMonth } from "./calendar";
import { projectBalance } from "./projection";
import type { PlannedEntry } from "./safe-to-spend";

/** A planned item with what names it: a stored transaction or an occurrence of a rule. */
export interface PlannedBill extends PlannedEntry {
  categoryId: string;
  description: string;
  ruleId: string | null;
  originalDate: string | null;
  transactionId: string | null;
}

export interface AlertsInput {
  today: string;
  balanceCents: number;
  planned: readonly PlannedBill[];
  /** Consumption of the month of `today`. */
  budgets: readonly BudgetConsumption[];
}

const RANK: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

export const toBill = (
  today: string,
  { date, amountCents, categoryId, description, ruleId, originalDate, transactionId }: PlannedBill,
): BillAlertParams => ({
  date,
  days: daysBetween(today, date),
  amountCents,
  categoryId,
  description,
  ruleId,
  originalDate,
  transactionId,
});

/** The first day, up to the end of the next month, that ends with less than zero. */
const balanceBelowZero = ({ today, balanceCents, planned }: AlertsInput): Alert[] => {
  const windowEnd = endOfMonth(today, 1);
  const { series } = projectBalance({
    today,
    days: daysBetween(today, windowEnd),
    balanceCents,
    planned,
  });
  const negative = series.find((day) => day.balanceCents < 0);
  return negative
    ? [
        {
          type: "BALANCE_BELOW_ZERO",
          severity: "critical",
          params: { date: negative.date, balanceCents: negative.balanceCents, windowEnd },
        },
      ]
    : [];
};

const budgetAlerts = ({ today, budgets }: AlertsInput): Alert[] =>
  budgets.flatMap(({ categoryId, state, percent, spentCents, limitCents }): Alert[] => {
    if (limitCents === null || percent === null) return [];
    const params = { categoryId, month: today.slice(0, 7), percent, spentCents, limitCents };
    if (state === "exceeded") return [{ type: "BUDGET_EXCEEDED", severity: "warning", params }];
    if (state === "nearLimit") return [{ type: "BUDGET_NEAR_LIMIT", severity: "info", params }];
    return [];
  });

const billsDueSoon = ({ today, planned }: AlertsInput): Alert[] => {
  const last = addDays(today, ALERT_THRESHOLDS.billDueSoonDays);
  return planned
    .filter(({ type, date }) => type === "expense" && date >= today && date <= last)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((bill) => ({
      type: "BILL_DUE_SOON",
      severity: "warning",
      params: toBill(today, bill),
    }));
};

const noUpcomingIncome = ({ today, planned }: AlertsInput): Alert[] => {
  const month = endOfMonth(today, 1).slice(0, 7);
  const hasIncome = planned.some(({ type, date }) => type === "income" && date.startsWith(month));
  return hasIncome ? [] : [{ type: "NO_UPCOMING_INCOME", severity: "info", params: { month } }];
};

/** Business rule: spec §8.4. Most severe first. */
export const generateAlerts = (input: AlertsInput): Alert[] =>
  [balanceBelowZero, billsDueSoon, budgetAlerts, noUpcomingIncome]
    .flatMap((rule) => rule(input))
    .sort((a, b) => RANK[a.severity] - RANK[b.severity]);
