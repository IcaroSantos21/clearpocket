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
