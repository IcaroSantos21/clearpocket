import { z } from "zod";
import { dashboardQuerySchema } from "./dashboard";

export const DEFAULT_PROJECTION_DAYS = 30;
export const MAX_PROJECTION_DAYS = 365;

/** Query strings arrive as text, so the number is converted. */
export const projectionQuerySchema = dashboardQuerySchema.extend({
  days: z.coerce.number().int().min(1).max(MAX_PROJECTION_DAYS).default(DEFAULT_PROJECTION_DAYS),
});

/** A rule whose occurrences the projection counts. */
export interface ProjectionRule {
  ruleId: string;
  categoryId: string;
  /** As the user typed it; empty when there is none. */
  description: string;
}

/** What the projection took for granted (PRJ-03), as data for the frontend to translate. */
export type ProjectionAssumption =
  | { code: "WINDOW"; params: { from: string; to: string; days: number } }
  | { code: "RECURRING_RULES_INCLUDED"; params: { rules: ProjectionRule[] } }
  | { code: "PLANNED_TRANSACTIONS_INCLUDED"; params: { count: number } }
  | { code: "OVERDUE_APPLIED_TODAY"; params: { count: number } }
  | { code: "UNREGISTERED_BILLS_EXCLUDED"; params: Record<string, never> };

export interface ProjectionDay {
  date: string;
  /** At the end of the day; negative is never clamped. */
  balanceCents: number;
  /** Planned for the day. Today's includes what is overdue. */
  incomeCents: number;
  expensesCents: number;
}

export interface Projection {
  series: ProjectionDay[];
  firstNegativeDate: string | null;
  assumptions: ProjectionAssumption[];
}
