import { z } from "zod";

/** Amount of a transaction or budget: positive integer, in cents. The sign comes from the type. */
export const amountCentsSchema = z.number().int().positive();

/** Balances and safe-to-spend can be negative */
export const balanceCentsSchema = z.number().int();

export type AmountCents = z.infer<typeof amountCentsSchema>;
export type BalanceCents = z.infer<typeof balanceCentsSchema>;
