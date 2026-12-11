import { z } from "zod";

/** Text of a one-line field. The database rejects some control characters, so none gets there. */
export const singleLineSchema = z.string().regex(/^\P{Cc}*$/u);

/** For partial updates: a body with nothing to change is a mistake. */
export const requireChanges = (changes: object, context: z.RefinementCtx) => {
  // An unknown field is stripped before this runs, and is already reported on its own.
  if (context.issues.length === 0 && Object.keys(changes).length === 0) {
    context.addIssue({
      code: "too_small",
      origin: "object",
      minimum: 1,
      message: "Nothing to update",
    });
  }
};
