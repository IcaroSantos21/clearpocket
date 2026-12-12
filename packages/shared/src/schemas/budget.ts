import { z } from "zod";
import { amountCentsSchema } from "./money";

/** Month of a budget, `YYYY-MM`. The database has no year zero. */
export const monthSchema = z.string().regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/);

export type Month = z.infer<typeof monthSchema>;

export const BUDGET_STATES = ["none", "ok", "nearLimit", "exceeded"] as const;

export type BudgetState = (typeof BUDGET_STATES)[number];

export const listBudgetsQuerySchema = z.strictObject({ month: monthSchema });

export const setBudgetRequestSchema = z.strictObject({ limitCents: amountCentsSchema });

export type SetBudgetRequest = z.infer<typeof setBudgetRequestSchema>;

/** Both ends of the path of `PUT /budgets/:categoryId/:month`. */
export const budgetParamsSchema = z.object({ categoryId: z.uuid(), month: monthSchema });
