import type { Alert } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { useCategories, useCategoryName } from "../categories/use-categories";
import styles from "./Alerts.module.css";
import { alertId, useDismissedAlerts } from "./dismissed-alerts";
import { useAlerts } from "./use-dashboard";

/** A shape for each severity, next to the word, so color is not the only cue. */
const ICONS = {
  critical: "M12 3 22 20H2zM12 10v4M12 17h.01",
  warning: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v6M12 16h.01",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7h.01",
} as const;

const useAlertMessage = () => {
  const { t } = useTranslation();
  const { money, signedMoney, date, month } = useFormatters();
  const currency = useSession().data?.currency;
  const categories = useCategories();
  const categoryName = useCategoryName();
  const nameOf = (id: string) => categoryName(categories.data?.find((item) => item.id === id));

  return (alert: Alert): string => {
    switch (alert.type) {
      case "BALANCE_BELOW_ZERO":
        return t("alerts.message.BALANCE_BELOW_ZERO", {
          amount: signedMoney(alert.params.balanceCents, currency),
          date: date(alert.params.date),
        });
      case "BILL_DUE_SOON": {
        const { description, categoryId, amountCents, days } = alert.params;
        const values = {
          name: description || nameOf(categoryId),
          amount: money(amountCents, currency),
        };
        return days === 0
          ? t("alerts.message.BILL_DUE_TODAY", values)
          : t("alerts.message.BILL_DUE_SOON", { ...values, count: days });
      }
      case "BUDGET_NEAR_LIMIT":
      case "BUDGET_EXCEEDED": {
        const { categoryId, percent, spentCents, limitCents } = alert.params;
        return t(`alerts.message.${alert.type}`, {
          category: nameOf(categoryId),
          percent,
          spent: money(spentCents, currency),
          limit: money(limitCents, currency),
        });
      }
      case "NO_UPCOMING_INCOME":
        return t("alerts.message.NO_UPCOMING_INCOME", { month: month(alert.params.month) });
    }
  };
};

export function AlertsBanner() {
  const { t } = useTranslation();
  const query = useAlerts();
  const message = useAlertMessage();
  const { dismissed, dismiss } = useDismissedAlerts(useSession().data?.id ?? "");

  // The rest of the dashboard stands on its own, so a failure here is only said, not blocking.
  if (query.error && !query.data) {
    return (
      <p role="alert" className={styles.failure}>
        {t("alerts.unavailable")}
      </p>
    );
  }

  const visible = (query.data ?? []).filter(
    (alert) => alert.severity === "critical" || !dismissed.includes(alertId(alert)),
  );
  if (visible.length === 0) return null;

  return (
    <section aria-label={t("alerts.title")}>
      <ul className={styles.list}>
        {visible.map((alert) => {
          const text = message(alert);
          return (
            <li key={alertId(alert)} className={`${styles.alert} ${styles[alert.severity]}`}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={ICONS[alert.severity]} />
              </svg>
              <p>
                <strong>{t(`alerts.severity.${alert.severity}`)}:</strong> {text}
              </p>
              {alert.severity === "critical" ? null : (
                <button
                  type="button"
                  className={styles.dismiss}
                  aria-label={t("alerts.dismissName", { message: text })}
                  onClick={() => dismiss(alertId(alert))}
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
