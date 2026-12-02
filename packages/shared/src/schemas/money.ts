import { z } from "zod";

export const MAX_AMOUNT_CENTS = 2_147_483_647; // 2^31 - 1, max value for a signed 32-bit integer
/** Amount of a transaction or budget: positive integer, in cents. The sign comes from the type. */
export const amountCentsSchema = z.number().int().positive().max(MAX_AMOUNT_CENTS);

/** Balances and safe-to-spend can be negative */
export const balanceCentsSchema = z.number().int();

export type AmountCents = z.infer<typeof amountCentsSchema>;
export type BalanceCents = z.infer<typeof balanceCentsSchema>;
