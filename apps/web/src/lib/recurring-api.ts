import type {
  CreateRecurringRuleRequest,
  PostOccurrenceRequest,
  RecurrenceFrequency,
  TransactionType,
  UpdateOccurrenceRequest,
} from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export interface RecurringRule {
  id: string;
  categoryId: string;
  type: TransactionType;
  amountCents: number;
  description: string;
  frequency: RecurrenceFrequency;
  /** Weekly: 1 (Monday) to 7 (Sunday). Otherwise the day of the month. */
  dueDay: number;
  startDate: string;
  endDate: string | null;
}

export interface Occurrence {
  ruleId: string;
  /** The date the rule scheduled it; with the rule, what identifies it. */
  originalDate: string;
  date: string;
  categoryId: string;
  type: TransactionType;
  amountCents: number;
  description: string;
  edited: boolean;
  skipped: boolean;
}

export const listRules = async () =>
  (await apiFetch<{ items: RecurringRule[] }>("/recurring-rules")).items;

export const createRule = (rule: CreateRecurringRuleRequest) =>
  apiFetch<RecurringRule>("/recurring-rules", { method: "POST", body: JSON.stringify(rule) });

export const updateRule = (id: string, rule: CreateRecurringRuleRequest) =>
  apiFetch<RecurringRule>(`/recurring-rules/${id}`, {
    method: "PATCH",
    body: JSON.stringify(rule),
  });

export const deleteRule = (id: string) =>
  apiFetch<undefined>(`/recurring-rules/${id}`, { method: "DELETE" });

export const listOccurrences = async (from: string, to: string) =>
  (await apiFetch<{ items: Occurrence[] }>(`/recurring-rules/occurrences?from=${from}&to=${to}`))
    .items;

export const updateOccurrence = (
  ruleId: string,
  originalDate: string,
  changes: UpdateOccurrenceRequest,
) =>
  apiFetch<Occurrence>(`/recurring-rules/${ruleId}/occurrences/${originalDate}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });

export const postOccurrence = (
  ruleId: string,
  originalDate: string,
  confirmed: PostOccurrenceRequest,
) =>
  apiFetch<undefined>(`/recurring-rules/${ruleId}/occurrences/${originalDate}/post`, {
    method: "POST",
    body: JSON.stringify(confirmed),
  });
