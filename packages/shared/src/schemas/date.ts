import { z } from "zod";

/** Pure calendar date, `YYYY-MM-DD`, with no time or timezone. */
// The database has no year zero.
export const isoDateSchema = z.iso.date().regex(/^(?!0000)/);

export type IsoDate = z.infer<typeof isoDateSchema>;
