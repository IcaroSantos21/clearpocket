import { z } from "zod";
import type { AlertSeverity, AlertType } from "../constants/alerts";
import { isoDateSchema } from "./date";

/** Why safe-to-spend stops on its horizon date (spec §8.1). */
export type HorizonRule = "nextIncome" | "endOfNextMonth";

interface AlertOf<Type extends AlertType, Params> {
  type: Type;
  severity: AlertSeverity;
  /** Data for the frontend to translate; never text written by the API. */
  params: Params;
}

export interface BudgetAlertParams {
  categoryId: string;
  month: string;
  percent: number;
  spentCents: number;
  limitCents: number;
}

export interface BillAlertParams {
  date: string;
  /** Days from today to `date`. */
  days: number;
  amountCents: number;
  categoryId: string;
  /** As the user typed it. */
  description: string;
  ruleId: string | null;
  /** With `ruleId`, names the occurrence; `null` for a stored transaction. */
  originalDate: string | null;
  transactionId: string | null;
}

export type Alert =
  | AlertOf<"BALANCE_BELOW_ZERO", { date: string; balanceCents: number; windowEnd: string }>
  | AlertOf<"BUDGET_NEAR_LIMIT", BudgetAlertParams>
  | AlertOf<"BUDGET_EXCEEDED", BudgetAlertParams>
  | AlertOf<"BILL_DUE_SOON", BillAlertParams>
  | AlertOf<"NO_UPCOMING_INCOME", { month: string }>;

export const dashboardQuerySchema = z.strictObject({
  /** The date where the user is; the server's UTC date when left out. */
  today: isoDateSchema
    // Keeps the dates computed from it inside what the database and the domain handle.
    .refine((date) => date >= "1970-01-01" && date <= "9000-12-31")
    .optional(),
});

export interface SafeToSpend {
  /** Negative when the bills are above what there is; never clamped. */
  safeToSpendCents: number;
  horizonDate: string;
  horizonRule: HorizonRule;
  balanceCents: number;
  /** Planned income counted until the horizon. */
  incomeCents: number;
  /** Planned expenses counted until the horizon. */
  expensesCents: number;
}

/** A planned expense still to pay. `days` is negative when it is overdue. */
export type UpcomingBill = BillAlertParams;

export interface MonthTotals {
  month: string;
  incomeCents: number;
  expensesCents: number;
}

export interface CategorySpending {
  categoryId: string;
  spentCents: number;
}

export interface DashboardSummary {
  today: string;
  month: string;
  balanceCents: number;
  /** Posted in `month`. */
  incomeCents: number;
  expensesCents: number;
  upcomingBills: UpcomingBill[];
  /** The last 6 months up to `month`, oldest first. Posted only. */
  months: MonthTotals[];
  /** Posted expenses of `month`, the largest first. */
  categories: CategorySpending[];
}
