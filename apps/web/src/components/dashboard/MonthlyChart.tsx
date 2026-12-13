import type { MonthTotals } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFormatters } from "../../i18n/use-formatters";
import styles from "./Charts.module.css";

interface Props {
  months: MonthTotals[];
  currency: string | undefined;
}

/** Stripes on the expenses, so the two series differ by more than their color. */
const HATCH = "expenses-hatch";

export function MonthlyChart({ months, currency }: Props) {
  const { t } = useTranslation();
  const { money, month, shortMonth, compactNumber } = useFormatters();

  return (
    <>
      <ul className={styles.legend} aria-hidden="true">
        <li>
          <span className={`${styles.swatch} ${styles.income}`} />
          {t("transactions.type.income")}
        </li>
        <li>
          <span className={`${styles.swatch} ${styles.expenses}`} />
          {t("dashboard.charts.expenses")}
        </li>
      </ul>

      {/* The table below says the same to screen readers. */}
      <div className={styles.plot} aria-hidden="true">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 320, height: 220 }}
        >
          <BarChart data={months} barGap={2} accessibilityLayer={false}>
            <defs>
              <pattern id={HATCH} width="6" height="6" patternUnits="userSpaceOnUse">
                <rect width="6" height="6" fill="var(--color-chart-expenses)" />
                <path
                  d="M-1 1 1-1M0 6 6 0M5 7 7 5"
                  stroke="var(--color-surface)"
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="month"
              tickFormatter={shortMonth}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--color-text-muted)", fontSize: 12 }}
            />
            <YAxis
              width={44}
              tickFormatter={(cents: number) => compactNumber(cents / 100)}
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--color-text-muted)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "var(--color-field)" }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload as MonthTotals | undefined;
                if (!active || !row) return null;
                return (
                  <div className={styles.tooltip}>
                    <strong>{month(row.month)}</strong>
                    <span>
                      {t("transactions.type.income")}: {money(row.incomeCents, currency)}
                    </span>
                    <span>
                      {t("dashboard.charts.expenses")}: {money(row.expensesCents, currency)}
                    </span>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="incomeCents"
              fill="var(--color-chart-income)"
              radius={[8, 8, 8, 8]}
              maxBarSize={18}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expensesCents"
              fill={`url(#${HATCH})`}
              radius={[8, 8, 8, 8]}
              maxBarSize={18}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <table className="visually-hidden">
        <caption>{t("dashboard.charts.monthly")}</caption>
        <thead>
          <tr>
            <th scope="col">{t("dashboard.charts.month")}</th>
            <th scope="col">{t("transactions.type.income")}</th>
            <th scope="col">{t("dashboard.charts.expenses")}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((row) => (
            <tr key={row.month}>
              <th scope="row">{month(row.month)}</th>
              <td>{money(row.incomeCents, currency)}</td>
              <td>{money(row.expensesCents, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
