import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { useCategories, useCategoryName } from "../categories/use-categories";
import { DashboardCard } from "./DashboardCard";
import styles from "./Dashboard.module.css";
import { QueryState } from "./QueryState";
import { useSummary } from "./use-dashboard";

export function UpcomingBills() {
  const { t } = useTranslation();
  const { money, date } = useFormatters();
  const currency = useSession().data?.currency;
  const categories = useCategories();
  const categoryName = useCategoryName();
  const query = useSummary();

  const due = (days: number) => {
    if (days === 0) return t("dashboard.bills.today");
    return days < 0
      ? t("dashboard.bills.overdue", { count: -days })
      : t("dashboard.bills.inDays", { count: days });
  };

  return (
    <DashboardCard
      title={t("dashboard.bills.title")}
      to="/recurring"
      linkLabel={t("dashboard.safeToSpend.link")}
      icon="recurring"
      className={styles.third}
    >
      <QueryState query={query}>
        {({ upcomingBills }) =>
          upcomingBills.length ? (
            <ul className={styles.bills}>
              {upcomingBills.map((bill) => (
                <li key={`${bill.transactionId ?? bill.ruleId}-${bill.date}`}>
                  <span className={styles.billName}>
                    {bill.description ||
                      categoryName(categories.data?.find((item) => item.id === bill.categoryId))}
                  </span>
                  <span className={`${styles.billDue} ${bill.days < 0 ? styles.negative : ""}`}>
                    {due(bill.days)} · {date(bill.date)}
                  </span>
                  <span className={`num ${styles.billAmount}`}>
                    {money(bill.amountCents, currency)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t("dashboard.bills.empty")}</p>
          )
        }
      </QueryState>
    </DashboardCard>
  );
}
