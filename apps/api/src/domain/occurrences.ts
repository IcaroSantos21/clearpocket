import { recurrenceDates, type RecurrenceRule } from "./recurrence-dates";

export interface OccurrenceRule extends RecurrenceRule {
  id: string;
  categoryId: string;
  type: "income" | "expense";
  amountCents: number;
  description: string;
}

/** An edit or skip of one occurrence, found by its rule and the date the rule scheduled. */
export interface OccurrenceException {
  ruleId: string;
  originalDate: string;
  skipped: boolean;
  /** `null` keeps the amount of the rule. */
  amountCents: number | null;
  /** `null` keeps the scheduled date. */
  date: string | null;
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
  /** Its amount or date differs from the rule's. */
  edited: boolean;
  skipped: boolean;
}

/** An occurrence already recorded as a posted transaction. */
export interface PostedOccurrence {
  ruleId: string;
  originalDate: string;
}

interface Options {
  /** Skipped occurrences are left out unless asked for. */
  includeSkipped?: boolean;
  /** These are never returned: what was posted is no longer planned. */
  posted?: readonly PostedOccurrence[];
}

/**
 * Occurrences of the rules dated in `[from, to]`, by date and then by rule (REC-03, REC-04).
 * An exception that points to a date the rule does not schedule (any more) is ignored.
 */
export const expandOccurrences = (
  rules: readonly OccurrenceRule[],
  from: string,
  to: string,
  exceptions: readonly OccurrenceException[] = [],
  { includeSkipped = false, posted = [] }: Options = {},
): Occurrence[] =>
  rules
    .flatMap((rule) => {
      const own = new Map(
        exceptions.filter((e) => e.ruleId === rule.id).map((e) => [e.originalDate, e]),
      );
      // An occurrence moved into the window may come from a date outside it.
      const moved = [...own.keys()].filter((originalDate) => own.get(originalDate)?.date);
      const originals = new Set([
        ...recurrenceDates(rule, from, to),
        ...moved.filter((originalDate) => recurrenceDates(rule, originalDate, originalDate).length),
      ]);

      const done = new Set(posted.filter((p) => p.ruleId === rule.id).map((p) => p.originalDate));

      return [...originals].flatMap((originalDate): Occurrence[] => {
        if (done.has(originalDate)) return [];
        const exception = own.get(originalDate);
        const date = exception?.date ?? originalDate;
        if (date < from || date > to) return [];
        if (exception?.skipped && !includeSkipped) return [];

        return [
          {
            ruleId: rule.id,
            originalDate,
            date,
            categoryId: rule.categoryId,
            type: rule.type,
            amountCents: exception?.amountCents ?? rule.amountCents,
            description: rule.description,
            edited: Boolean(exception && (exception.amountCents !== null || exception.date)),
            skipped: exception?.skipped ?? false,
          },
        ];
      });
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.ruleId.localeCompare(b.ruleId));
