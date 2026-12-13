import type { DashboardSummary } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { DashboardCard } from "./DashboardCard";
import styles from "./Dashboard.module.css";
import { QueryState } from "./QueryState";
import { useSummary } from "./use-dashboard";

const cards = [
  { name: "balance", field: "balanceCents", to: "/transactions", icon: "budgets", tone: "" },
  {
    name: "income",
    field: "incomeCents",
    to: "/transactions?type=income",
    icon: "projection",
    tone: "positive",
  },
  {
    name: "expenses",
    field: "expensesCents",
    to: "/transactions?type=expense",
    icon: "transactions",
    tone: "negative",
  },
] as const satisfies readonly { field: keyof DashboardSummary; [key: string]: string }[];

export function SummaryCards() {
  const { t } = useTranslation();
  const { signedMoney } = useFormatters();
  const currency = useSession().data?.currency;
  const query = useSummary();

  return (
    <div className={styles.summary}>
      {cards.map((card) => (
        <DashboardCard
          key={card.name}
          title={t(`dashboard.summary.${card.name}`)}
          to={card.to}
          linkLabel={t(`dashboard.summary.${card.name}Link`)}
          icon={card.icon}
        >
          <QueryState query={query}>
            {(data) => {
              const cents = data[card.field];
              const tone = cents < 0 ? "negative" : card.tone;
              return (
                <p className={`num ${styles.stat} ${tone ? styles[tone] : ""}`}>
                  {signedMoney(cents, currency)}
                </p>
              );
            }}
          </QueryState>
        </DashboardCard>
      ))}
    </div>
  );
}
