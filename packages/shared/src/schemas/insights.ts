import { z } from "zod";
import { isoDateSchema } from "./date";

/** Longest period that can be compared, as the days between `from` and `to`. */
export const MAX_INSIGHTS_SPAN_DAYS = 365;

const DAY_MS = 86_400_000;

// Keeps the dates computed from them inside what the database and the domain handle.
const day = isoDateSchema.refine((date) => date >= "1970-01-01" && date <= "9000-12-31");

export const insightsQuerySchema = z
  .strictObject({ from: day, to: day })
  .superRefine(({ from, to }, context) => {
    const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
    if (days < 0 || days > MAX_INSIGHTS_SPAN_DAYS) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "`to` must be from `from` up to a year after it",
      });
    }
  });

export interface InsightTransaction {
  id: string;
  date: string;
  amountCents: number;
  /** As the user typed it. */
  description: string;
}

export interface InsightParams {
  categoryId: string;
  currentCents: number;
  previousCents: number;
  increaseCents: number;
  /** `null` when nothing was spent before. */
  percent: number | null;
  /** The largest of the period, which explain the increase. */
  topTransactions: InsightTransaction[];
}

/** A relevant change in a category, as data for the frontend to translate. */
export interface Insight {
  code: "SPENDING_INCREASED" | "NEW_SPENDING";
  params: InsightParams;
}

export interface InsightsReport {
  /** Both ends are included. */
  period: { from: string; to: string };
  previousPeriod: { from: string; to: string };
  /** The largest increase first. */
  items: Insight[];
}
