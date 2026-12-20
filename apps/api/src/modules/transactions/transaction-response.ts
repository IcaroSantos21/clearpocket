import type { Prisma } from "../../generated/prisma/client";

/** What the API says about a transaction. */
export const publicTransaction = {
  id: true,
  categoryId: true,
  type: true,
  status: true,
  amountCents: true,
  date: true,
  description: true,
  recurringRuleId: true,
} satisfies Prisma.TransactionSelect;

type Row = Prisma.TransactionGetPayload<{ select: typeof publicTransaction }>;

export const toResponse = (row: Row) => ({ ...row, date: row.date.toISOString().slice(0, 10) });
