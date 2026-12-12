import type { BudgetState, Month, SetBudgetRequest } from "@clearpocket/shared";
import { apiFetch } from "./api-client";
import type { Category } from "./categories-api";

export interface BudgetRow {
  category: Category;
  categoryId: string;
  limitCents: number | null;
  spentCents: number;
  /** Negative when the budget is exceeded. */
  remainingCents: number | null;
  percent: number | null;
  state: BudgetState;
}

export interface BudgetMonth {
  month: Month;
  items: BudgetRow[];
}

export const listBudgets = (month: Month) => apiFetch<BudgetMonth>(`/budgets?month=${month}`);

export const setBudget = (categoryId: string, month: Month, request: SetBudgetRequest) =>
  apiFetch(`/budgets/${categoryId}/${month}`, { method: "PUT", body: JSON.stringify(request) });
