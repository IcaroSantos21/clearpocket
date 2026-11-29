import { z } from "zod";

/** Pure calendar date, `YYYY-MM-DD`, with no time or timezone. */
export const isoDateSchema = z.iso.date();

export type IsoDate = z.infer<typeof isoDateSchema>;
