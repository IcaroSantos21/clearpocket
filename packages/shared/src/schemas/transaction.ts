import { z } from "zod";
import { requireChanges, singleLineSchema } from "./common";
import { isoDateSchema } from "./date";
import { amountCentsSchema } from "./money";

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export const TRANSACTION_STATUSES = ["planned", "posted"] as const;
export const DESCRIPTION_MAX_LENGTH = 200;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);
export const transactionStatusSchema = z.enum(TRANSACTION_STATUSES);
export const descriptionSchema = singleLineSchema.max(DESCRIPTION_MAX_LENGTH);

const fields = {
  type: transactionTypeSchema,
  status: transactionStatusSchema,
  amountCents: amountCentsSchema,
  date: isoDateSchema,
  categoryId: z.uuid(),
  description: descriptionSchema,
};

export const createTransactionRequestSchema = z.strictObject({
  ...fields,
  description: descriptionSchema.default(""),
});

export type CreateTransactionRequest = z.input<typeof createTransactionRequestSchema>;

export const updateTransactionRequestSchema = z
  .strictObject(fields)
  .partial()
  .superRefine(requireChanges);

export type UpdateTransactionRequest = z.infer<typeof updateTransactionRequestSchema>;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
/** Far beyond any real list, and keeps the database offset in range. */
const MAX_PAGE = 1_000_000;

/** Query strings arrive as text, so the numbers are converted. */
export const listTransactionsQuerySchema = z
  .strictObject({
    from: isoDateSchema.optional(),
    to: isoDateSchema.optional(),
    categoryId: z.uuid().optional(),
    type: transactionTypeSchema.optional(),
    status: transactionStatusSchema.optional(),
    page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  })
  .superRefine(({ from, to }, context) => {
    // Both ends are inclusive, so the same day is a valid period.
    if (from && to && to < from) {
      context.addIssue({
        code: "too_small",
        origin: "string",
        minimum: 0,
        path: ["to"],
        message: "`to` must not be before `from`",
      });
    }
  });
