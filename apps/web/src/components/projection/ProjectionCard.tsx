import type { Projection } from "@clearpocket/shared";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { Card } from "../ui/Card";
import styles from "./Projection.module.css";

// The chart library is large, so it is fetched only when there is a chart to draw.
const ProjectionChart = lazy(async () => ({
  default: (await import("./ProjectionChart")).ProjectionChart,
}));

export function ProjectionCard({ projection }: { projection: Projection }) {
  const { t } = useTranslation();
  const { date, signedMoney } = useFormatters();
  const currency = useSession().data?.currency;
  const { series, firstNegativeDate } = projection;
  const last = series[series.length - 1];

  // The days that move the balance, plus both ends: the rest repeats the line above.
  const rows = series.filter(
    (day, index) =>
      index === 0 || index === series.length - 1 || day.incomeCents || day.expensesCents,
  );

  return (
    <Card className={styles.chartCard}>
      <p className={`${styles.verdict} ${firstNegativeDate ? styles.negative : ""}`}>
        {/* The mark and the sentence say it too, not only the color. */}
        <span aria-hidden="true">{firstNegativeDate ? "⚠" : "✓"} </span>
        {firstNegativeDate
          ? t("projection.goesNegative", { date: date(firstNegativeDate) })
          : t("projection.staysPositive", { date: last ? date(last.date) : "" })}
      </p>

      {/* The table below says the same to screen readers. */}
      <div className={styles.plot} aria-hidden="true">
        <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
          <ProjectionChart projection={projection} currency={currency} />
        </Suspense>
      </div>

      <table className="visually-hidden">
        <caption>{t("projection.chart")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("transactions.fields.date")}</th>
            <th scope="col">{t("dashboard.safeToSpend.balance")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((day) => (
            <tr key={day.date}>
              <th scope="row">{date(day.date)}</th>
              <td>{signedMoney(day.balanceCents, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
