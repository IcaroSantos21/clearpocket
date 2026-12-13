import type { HorizonRule } from "@clearpocket/shared";
import { addDays, endOfMonth } from "./calendar";

export interface PlannedEntry {
  type: "income" | "expense";
  amountCents: number;
  /** `YYYY-MM-DD`. */
  date: string;
}

export interface SafeToSpend {
  /** Negative when the bills are above what there is; never clamped. */
  safeToSpendCents: number;
  horizonDate: string;
  horizonRule: HorizonRule;
  balanceCents: number;
  incomeCents: number;
  expensesCents: number;
}

interface Input {
  today: string;
  balanceCents: number;
  /** Planned items only: stored planned transactions and occurrences of recurring rules. */
  planned: readonly PlannedEntry[];
}

const sum = (entries: readonly PlannedEntry[]) =>
  entries.reduce((total, { amountCents }) => total + amountCents, 0);

/** Business rule: spec §8.1. */
export const calculateSafeToSpend = ({ today, balanceCents, planned }: Input): SafeToSpend => {
  const nextIncome = planned
    .filter(({ type, date }) => type === "income" && date > today)
    .map(({ date }) => date)
    .sort()[0];
  const horizonRule: HorizonRule = nextIncome ? "nextIncome" : "endOfNextMonth";
  const horizonDate = nextIncome ? addDays(nextIncome, -1) : endOfMonth(today, 1);

  const incomeCents = sum(
    planned.filter(({ type, date }) => type === "income" && date < horizonDate),
  );
  const expensesCents = sum(
    planned.filter(({ type, date }) => type === "expense" && date <= horizonDate),
  );

  return {
    safeToSpendCents: balanceCents + incomeCents - expensesCents,
    horizonDate,
    horizonRule,
    balanceCents,
    incomeCents,
    expensesCents,
  };
};
