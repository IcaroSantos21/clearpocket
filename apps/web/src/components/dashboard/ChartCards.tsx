import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { useSession } from "../../lib/session";
import { DashboardCard } from "./DashboardCard";
import styles from "./Dashboard.module.css";
import { QueryState } from "./QueryState";
import { useSummary } from "./use-dashboard";

// The chart library is large, so it is fetched only when there is a chart to draw.
const CategoryChart = lazy(async () => ({
  default: (await import("./CategoryChart")).CategoryChart,
}));
const MonthlyChart = lazy(async () => ({
  default: (await import("./MonthlyChart")).MonthlyChart,
}));

export function ChartCards() {
  const { t } = useTranslation();
  const currency = useSession().data?.currency;
  const query = useSummary();

  return (
    <>
      <DashboardCard
        title={t("dashboard.charts.monthly")}
        to="/transactions"
        linkLabel={t("dashboard.summary.balanceLink")}
        icon="insights"
        className={styles.third}
      >
        <QueryState query={query}>
          {({ months }) =>
            months.some((row) => row.incomeCents || row.expensesCents) ? (
              <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
                <MonthlyChart months={months} currency={currency} />
              </Suspense>
            ) : (
              <p>{t("dashboard.charts.noMonths")}</p>
            )
          }
        </QueryState>
      </DashboardCard>

      <DashboardCard
        title={t("dashboard.charts.categories")}
        to="/budgets"
        linkLabel={t("dashboard.charts.budgetsLink")}
        icon="budgets"
        className={styles.third}
      >
        <QueryState query={query}>
          {({ categories }) =>
            categories.length ? (
              <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
                <CategoryChart categories={categories} currency={currency} />
              </Suspense>
            ) : (
              <p>{t("dashboard.charts.noSpending")}</p>
            )
          }
        </QueryState>
      </DashboardCard>
    </>
  );
}
