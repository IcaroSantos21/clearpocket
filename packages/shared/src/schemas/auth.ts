import { z } from "zod";

/** Emails are stored and looked up in lowercase, without surrounding spaces. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** The password is never trimmed or normalized. */
export const passwordSchema = z.string().min(8).max(128);

export const registerRequestSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
