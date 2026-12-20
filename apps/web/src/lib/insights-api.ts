import type { InsightsReport } from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export const getInsights = (from: string, to: string) =>
  apiFetch<InsightsReport>(`/insights?from=${from}&to=${to}`);
