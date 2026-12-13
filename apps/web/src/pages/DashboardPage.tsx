import { useTranslation } from "react-i18next";
import { ChartCards } from "../components/dashboard/ChartCards";
import styles from "../components/dashboard/Dashboard.module.css";
import { SafeToSpendCard } from "../components/dashboard/SafeToSpendCard";
import { SummaryCards } from "../components/dashboard/SummaryCards";

export function DashboardPage() {
  const { t } = useTranslation();

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("dashboard.title")}</h1>
      </div>
      <div className={styles.grid}>
        <SafeToSpendCard />
        <SummaryCards />
        <ChartCards />
      </div>
    </section>
  );
}
