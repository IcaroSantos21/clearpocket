import type { Alert } from "@clearpocket/shared";
import { useState } from "react";

/** What makes an alert the same one tomorrow; a new bill or month is a new alert. */
export const alertId = (alert: Alert): string => {
  switch (alert.type) {
    case "BALANCE_BELOW_ZERO":
      return alert.type;
    case "BILL_DUE_SOON": {
      const { ruleId, transactionId, date } = alert.params;
      return `${alert.type}:${transactionId ?? ruleId}:${date}`;
    }
    case "BUDGET_NEAR_LIMIT":
    case "BUDGET_EXCEEDED":
      return `${alert.type}:${alert.params.categoryId}:${alert.params.month}`;
    case "NO_UPCOMING_INCOME":
      return `${alert.type}:${alert.params.month}`;
  }
};

const read = (key: string): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
};

/** Kept in this browser, per user. Without storage it lasts as long as the page. */
export const useDismissedAlerts = (userId: string) => {
  const key = `clearpocket.dismissedAlerts.${userId}`;
  const [dismissed, setDismissed] = useState(() => read(key));

  const dismiss = (id: string) => {
    const next = [...dismissed.filter((other) => other !== id), id].slice(-100);
    setDismissed(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage can be full or blocked; the alert still leaves the screen.
    }
  };

  return { dismissed, dismiss };
};
