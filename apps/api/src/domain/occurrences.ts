import { recurrenceDates, type RecurrenceRule } from "./recurrence-dates";

export interface OccurrenceRule extends RecurrenceRule {
  id: string;
  categoryId: string;
  type: "income" | "expense";
  amountCents: number;
  description: string;
}

/** A planned item computed from a rule (ADR-001). It has no id: the rule and the date are it. */
export interface Occurrence {
  ruleId: string;
  /** The date the rule scheduled it. This is what identifies the occurrence. */
  originalDate: string;
  date: string;
  categoryId: string;
  type: "income" | "expense";
  amountCents: number;
  description: string;
}

/** Occurrences of the rules dated in `[from, to]`, by date and then by rule (REC-03). */
export const expandOccurrences = (
  rules: readonly OccurrenceRule[],
  from: string,
  to: string,
): Occurrence[] =>
  rules
    .flatMap((rule) =>
      recurrenceDates(rule, from, to).map((date) => ({
        ruleId: rule.id,
        originalDate: date,
        date,
        categoryId: rule.categoryId,
        type: rule.type,
        amountCents: rule.amountCents,
        description: rule.description,
      })),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.ruleId.localeCompare(b.ruleId));
