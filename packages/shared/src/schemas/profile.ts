import { z } from "zod";
import { MAX_AMOUNT_CENTS } from "./money";

export const LOCALES = ["en", "pt-BR"] as const;

export const localeSchema = z.enum(LOCALES);

export type Locale = z.infer<typeof localeSchema>;

/** A balance, so zero and negative values are valid. The bound is the database column. */
const openingBalanceCentsSchema = z.number().int().min(-MAX_AMOUNT_CENTS).max(MAX_AMOUNT_CENTS);

export const updateProfileRequestSchema = z
  .strictObject({
    locale: localeSchema,
    currency: z.string().regex(/^[A-Z]{3}$/),
    openingBalanceCents: openingBalanceCentsSchema,
  })
  .partial()
  .superRefine((changes, context) => {
    // An unknown field is stripped before this runs, and is already reported on its own.
    if (context.issues.length === 0 && Object.keys(changes).length === 0) {
      context.addIssue({
        code: "too_small",
        origin: "object",
        minimum: 1,
        message: "Nothing to update",
      });
    }
  });

export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
