export const ALERT_TYPES = [
  "BALANCE_BELOW_ZERO",
  "BUDGET_NEAR_LIMIT",
  "BUDGET_EXCEEDED",
  "BILL_DUE_SOON",
  "NO_UPCOMING_INCOME",
] as const;

export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_SEVERITIES = ["info", "warning", "critical"] as const;

export type AlertSeverities = (typeof ALERT_SEVERITIES)[number];

export const ALERT_THRESHOLDS = {
  budgetNearLimitPercent: 80,
  budgetExceededPercent: 100,
  billDueSoonDays: 3,
} as const;
