import { z } from "zod";
import { requireChanges } from "./common";
import { isoDateSchema } from "./date";
import { amountCentsSchema } from "./money";
import { descriptionSchema, transactionTypeSchema } from "./transaction";

export const RECURRENCE_FREQUENCIES = ["monthly", "weekly", "yearly"] as const;

export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

export const recurrenceFrequencySchema = z.enum(RECURRENCE_FREQUENCIES);

const fields = {
  type: transactionTypeSchema,
  amountCents: amountCentsSchema,
  categoryId: z.uuid(),
  description: descriptionSchema,
  frequency: recurrenceFrequencySchema,
  /** Monthly and yearly: day of the month (1-31). Weekly: weekday, 1 (Monday) to 7 (Sunday). */
  dueDay: z.number().int().min(1).max(31),
  startDate: isoDateSchema,
  endDate: isoDateSchema.nullable(),
};

/** Rules that involve more than one field, so they run on the whole rule. */
export const checkRecurringRule = (
  rule: { frequency?: string; dueDay?: number; startDate?: string; endDate?: string | null },
  context: z.RefinementCtx,
) => {
  if (rule.frequency === "weekly" && rule.dueDay !== undefined && rule.dueDay > 7) {
    context.addIssue({
      code: "too_big",
      origin: "number",
      maximum: 7,
      inclusive: true,
      path: ["dueDay"],
      message: "A weekly rule's due day is the weekday, from 1 to 7",
    });
  }
  // The end is included, so ending on the start day is a rule with one date.
  if (rule.endDate && rule.startDate && rule.endDate < rule.startDate) {
    context.addIssue({
      code: "too_small",
      origin: "string",
      minimum: 0,
      path: ["endDate"],
      message: "`endDate` must not be before `startDate`",
    });
  }
};

export const createRecurringRuleRequestSchema = z
  .strictObject({
    ...fields,
    description: descriptionSchema.default(""),
    endDate: fields.endDate.default(null),
  })
  .superRefine(checkRecurringRule);

export type CreateRecurringRuleRequest = z.input<typeof createRecurringRuleRequestSchema>;

export const updateRecurringRuleRequestSchema = z
  .strictObject(fields)
  .partial()
  .superRefine(requireChanges);

export type UpdateRecurringRuleRequest = z.infer<typeof updateRecurringRuleRequestSchema>;

/** Longest period of occurrences in one request, as the days between `from` and `to`. */
export const MAX_OCCURRENCES_SPAN_DAYS = 365;

const DAY_MS = 86_400_000;

export const listOccurrencesQuerySchema = z
  .strictObject({
    from: isoDateSchema,
    to: isoDateSchema,
    includeSkipped: z.enum(["true", "false"]).default("false"),
  })
  .superRefine(({ from, to }, context) => {
    const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;
    if (days < 0 || days > MAX_OCCURRENCES_SPAN_DAYS) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "`to` must be from `from` up to a year after it",
      });
    }
  });

/** The `:id` and `:originalDate` of the routes of one occurrence. */
export const occurrenceParamsSchema = z.object({ id: z.uuid(), originalDate: isoDateSchema });

/** Edit, skip or restore one occurrence. What is not sent stays as it was. */
export const updateOccurrenceRequestSchema = z
  .strictObject({ amountCents: amountCentsSchema, date: isoDateSchema, skipped: z.boolean() })
  .partial()
  .superRefine(requireChanges);

export type UpdateOccurrenceRequest = z.infer<typeof updateOccurrenceRequestSchema>;

/** Record one occurrence as posted. What is not sent is what the occurrence already says. */
export const postOccurrenceRequestSchema = z
  .strictObject({ amountCents: amountCentsSchema, date: isoDateSchema })
  .partial();

export type PostOccurrenceRequest = z.infer<typeof postOccurrenceRequestSchema>;
