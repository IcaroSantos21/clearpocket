export interface InsightTransaction {
  id: string;
  date: string;
  amountCents: number;
  /** As the user typed it. */
  description: string;
}

export interface InsightParams {
  categoryId: string;
  currentCents: number;
  previousCents: number;
  increaseCents: number;
  /** `null` when nothing was spent before. */
  percent: number | null;
  /** The largest of the period, which explain the increase. */
  topTransactions: InsightTransaction[];
}

/** A relevant change in a category, as data for the frontend to translate. */
export interface Insight {
  code: "SPENDING_INCREASED" | "NEW_SPENDING";
  params: InsightParams;
}
