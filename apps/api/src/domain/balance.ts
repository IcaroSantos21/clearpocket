export interface BalanceEntry {
  type: "income" | "expense";
  status: "planned" | "posted";
  /** One transaction, or the sum of several of the same type and status. */
  amountCents: number;
}

interface Input {
  openingBalanceCents: number;
  transactions: readonly BalanceEntry[];
}

/** Business rule: spec §7. Opening balance + posted income - posted expenses. */
export const calculateBalance = ({ openingBalanceCents, transactions }: Input): number =>
  transactions.reduce(
    (balance, { type, status, amountCents }) =>
      status !== "posted" ? balance : balance + (type === "income" ? amountCents : -amountCents),
    openingBalanceCents,
  );
