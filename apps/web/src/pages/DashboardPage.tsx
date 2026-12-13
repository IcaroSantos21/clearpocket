import { useTranslation } from "react-i18next";
import { AlertsBanner } from "../components/dashboard/AlertsBanner";
import { ChartCards } from "../components/dashboard/ChartCards";
import styles from "../components/dashboard/Dashboard.module.css";
import { SafeToSpendCard } from "../components/dashboard/SafeToSpendCard";
import { SummaryCards } from "../components/dashboard/SummaryCards";
import { UpcomingBills } from "../components/dashboard/UpcomingBills";

export function DashboardPage() {
  const { t } = useTranslation();

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("dashboard.title")}</h1>
      </div>
      <AlertsBanner />
      <div className={styles.grid}>
        <SafeToSpendCard />
        <SummaryCards />
        <ChartCards />
        <UpcomingBills />
      </div>
    </section>
  );
}
