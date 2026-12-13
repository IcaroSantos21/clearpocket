import type { AlertSeverity, AlertType } from "../constants/alerts";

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
  transactionId: string | null;
}

export type Alert =
  | AlertOf<"BALANCE_BELOW_ZERO", { date: string; balanceCents: number; windowEnd: string }>
  | AlertOf<"BUDGET_NEAR_LIMIT", BudgetAlertParams>
  | AlertOf<"BUDGET_EXCEEDED", BudgetAlertParams>
  | AlertOf<"BILL_DUE_SOON", BillAlertParams>
  | AlertOf<"NO_UPCOMING_INCOME", { month: string }>;
