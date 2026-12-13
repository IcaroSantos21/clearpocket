import type { Alert, DashboardSummary, SafeToSpend } from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export const dashboardKey = ["dashboard"] as const;

// `today` goes along because only the browser knows the date where the user is.
export const getSummary = (today: string) =>
  apiFetch<DashboardSummary>(`/dashboard/summary?today=${today}`);

export const getSafeToSpend = (today: string) =>
  apiFetch<SafeToSpend>(`/dashboard/safe-to-spend?today=${today}`);

export const listAlerts = async (today: string) =>
  (await apiFetch<{ items: Alert[] }>(`/alerts?today=${today}`)).items;
