import type {
  Projection,
  ProjectionAssumption,
  ProjectionDay,
  ProjectionRule,
} from "@clearpocket/shared";
import type { PlannedBill } from "./alerts";
import { addDays } from "./calendar";

interface Input {
  today: string;
  /** The window goes from `today` to this many days after it, both included. */
  days: number;
  balanceCents: number;
  /** Planned items only: stored planned transactions and occurrences of recurring rules. */
  planned: readonly PlannedBill[];
}

const assumptionsFor = (
  today: string,
  days: number,
  included: readonly PlannedBill[],
): ProjectionAssumption[] => {
  const rules = new Map<string, ProjectionRule>();
  let transactions = 0;
  for (const { ruleId, transactionId, categoryId, description } of included) {
    if (transactionId !== null) transactions += 1;
    else if (ruleId !== null) rules.set(ruleId, { ruleId, categoryId, description });
  }
  const overdue = included.filter(({ date }) => date < today).length;

  return [
    { code: "WINDOW", params: { from: today, to: addDays(today, days), days } },
    ...(rules.size
      ? [{ code: "RECURRING_RULES_INCLUDED" as const, params: { rules: [...rules.values()] } }]
      : []),
    ...(transactions
      ? [{ code: "PLANNED_TRANSACTIONS_INCLUDED" as const, params: { count: transactions } }]
      : []),
    ...(overdue ? [{ code: "OVERDUE_APPLIED_TODAY" as const, params: { count: overdue } }] : []),
    { code: "UNREGISTERED_BILLS_EXCLUDED", params: {} },
  ];
};

/** Daily projected balance. Business rule: spec §8.2. */
export const projectBalance = ({ today, days, balanceCents, planned }: Input): Projection => {
  const to = addDays(today, days);
  const included = planned.filter(({ date }) => date <= to);

  const changes = new Map<string, { incomeCents: number; expensesCents: number }>();
  for (const { type, amountCents, date } of included) {
    // What is overdue has not happened yet, so the earliest it can is today.
    const day = date < today ? today : date;
    const change = changes.get(day) ?? { incomeCents: 0, expensesCents: 0 };
    change[type === "income" ? "incomeCents" : "expensesCents"] += amountCents;
    changes.set(day, change);
  }

  let balance = balanceCents;
  const series: ProjectionDay[] = Array.from({ length: days + 1 }, (_, index) => {
    const date = addDays(today, index);
    const { incomeCents, expensesCents } = changes.get(date) ?? {
      incomeCents: 0,
      expensesCents: 0,
    };
    balance += incomeCents - expensesCents;
    return { date, balanceCents: balance, incomeCents, expensesCents };
  });

  return {
    series,
    firstNegativeDate: series.find((day) => day.balanceCents < 0)?.date ?? null,
    assumptions: assumptionsFor(today, days, included),
  };
};
