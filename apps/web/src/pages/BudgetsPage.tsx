import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { BudgetCard, budgetsKey } from "../components/budgets/BudgetCard";
import styles from "../components/budgets/Budgets.module.css";
import { Button } from "../components/ui/Button";
import { useFormatters } from "../i18n/use-formatters";
import { listBudgets } from "../lib/budgets-api";
import { errorKey } from "../lib/error-key";
import { currentMonth, parseMonth, shiftMonth } from "../lib/month";

export function BudgetsPage() {
  const { t } = useTranslation();
  const { month: formatMonth } = useFormatters();
  // The month lives in the address, so reload, back and a shared link keep it.
  const [params, setParams] = useSearchParams();
  const month = parseMonth(params.get("month")) ?? currentMonth();

  const { data, error, refetch } = useQuery({
    queryKey: budgetsKey(month),
    queryFn: () => listBudgets(month),
  });

  const goTo = (next: string) => setParams({ month: next });

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("budgets.title")}</h1>
        <div className={styles.month} role="group" aria-label={t("budgets.month")}>
          <Button
            variant="secondary"
            aria-label={t("budgets.previousMonth")}
            onClick={() => goTo(shiftMonth(month, -1))}
          >
            ‹
          </Button>
          <span className={styles.monthName} aria-live="polite">
            {formatMonth(month)}
          </span>
          <Button
            variant="secondary"
            aria-label={t("budgets.nextMonth")}
            onClick={() => goTo(shiftMonth(month, 1))}
          >
            ›
          </Button>
        </div>
      </div>

      {error ? (
        <div className="stack">
          <p role="alert" className={styles.alert}>
            {t(errorKey(error))}
          </p>
          <div>
            <Button variant="secondary" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        </div>
      ) : null}
      {!data && !error ? <p role="status">{t("common.loading")}</p> : null}
      {data ? (
        <ul className={styles.grid} aria-label={t("budgets.title")}>
          {data.items.map((row) => (
            <BudgetCard key={`${month}-${row.categoryId}`} row={row} month={month} />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
