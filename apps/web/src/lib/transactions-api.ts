import type {
  CreateTransactionRequest,
  TransactionStatus,
  TransactionType,
} from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export interface Transaction {
  id: string;
  categoryId: string;
  type: TransactionType;
  status: TransactionStatus;
  amountCents: number;
  date: string;
  description: string;
  recurringRuleId: string | null;
}

export interface TransactionPage {
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
}

export const listTransactions = (params: URLSearchParams) =>
  apiFetch<TransactionPage>(params.size ? `/transactions?${params}` : "/transactions");

export const createTransaction = (transaction: CreateTransactionRequest) =>
  apiFetch<Transaction>("/transactions", { method: "POST", body: JSON.stringify(transaction) });

export const updateTransaction = (id: string, changes: CreateTransactionRequest) =>
  apiFetch<Transaction>(`/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });

export const deleteTransaction = (id: string) =>
  apiFetch<undefined>(`/transactions/${id}`, { method: "DELETE" });
