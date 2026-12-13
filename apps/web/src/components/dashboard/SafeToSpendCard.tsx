import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { DashboardCard } from "./DashboardCard";
import styles from "./Dashboard.module.css";
import { QueryState } from "./QueryState";
import { useSafeToSpend } from "./use-dashboard";

export function SafeToSpendCard() {
  const { t } = useTranslation();
  const { money, signedMoney, date } = useFormatters();
  const currency = useSession().data?.currency;
  const query = useSafeToSpend();

  return (
    <DashboardCard
      title={t("dashboard.safeToSpend.title")}
      to="/recurring"
      linkLabel={t("dashboard.safeToSpend.link")}
      icon="recurring"
      className={styles.hero}
    >
      <QueryState query={query}>
        {(data) => {
          const until = date(data.horizonDate);
          const isShort = data.safeToSpendCents < 0;
          return (
            <>
              <p className={`num ${styles.heroValue} ${isShort ? styles.short : ""}`}>
                {signedMoney(data.safeToSpendCents, currency)}
              </p>
              {isShort ? (
                <p className={styles.shortMessage}>
                  {t("dashboard.safeToSpend.short", {
                    amount: money(-data.safeToSpendCents, currency),
                    date: until,
                  })}
                </p>
              ) : null}
              <p className={styles.heroReason}>
                {t(`dashboard.safeToSpend.horizon.${data.horizonRule}`, { date: until })}
              </p>
              {/* How the number was reached: balance + income - bills. */}
              <dl className={styles.parts}>
                <div className={styles.part}>
                  <dt>{t("dashboard.safeToSpend.balance")}</dt>
                  <dd className="num">{signedMoney(data.balanceCents, currency)}</dd>
                </div>
                <div className={styles.part}>
                  <dt>
                    <span aria-hidden="true">+ </span>
                    {t("dashboard.safeToSpend.income")}
                  </dt>
                  <dd className="num">{money(data.incomeCents, currency)}</dd>
                </div>
                <div className={styles.part}>
                  <dt>
                    <span aria-hidden="true">− </span>
                    {t("dashboard.safeToSpend.expenses")}
                  </dt>
                  <dd className="num">{money(data.expensesCents, currency)}</dd>
                </div>
              </dl>
            </>
          );
        }}
      </QueryState>
    </DashboardCard>
  );
}
