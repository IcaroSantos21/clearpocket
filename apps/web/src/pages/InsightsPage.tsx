import { insightsQuerySchema, INSIGHT_THRESHOLDS } from "@clearpocket/shared";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { QueryState } from "../components/dashboard/QueryState";
import { InsightCard } from "../components/insights/InsightCard";
import styles from "../components/insights/Insights.module.css";
import { Input } from "../components/ui/Input";
import { useFormatters } from "../i18n/use-formatters";
import { today } from "../lib/calendar";
import { getInsights } from "../lib/insights-api";
import { useSession } from "../lib/session";

export function InsightsPage() {
  const { t } = useTranslation();
  const { money, date } = useFormatters();
  const currency = useSession().data?.currency;
  // The period lives in the address, so reload, back and a shared link keep it.
  const [params, setParams] = useSearchParams();
  const now = today();
  const from = params.get("from") ?? `${now.slice(0, 7)}-01`;
  const to = params.get("to") ?? now;
  const isValid = insightsQuerySchema.safeParse({ from, to }).success;

  const query = useQuery({
    queryKey: ["insights", from, to],
    queryFn: () => getInsights(from, to),
    enabled: isValid,
    // Other screens change these numbers, so coming back always asks again.
    staleTime: 0,
  });

  const setPeriod = (name: "from" | "to", value: string) =>
    setParams({ from, to, [name]: value }, { replace: true });

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("insights.title")}</h1>
      </div>

      <div className={styles.period}>
        <Input
          label={t("transactions.filters.from")}
          type="date"
          value={from}
          onChange={(event) => setPeriod("from", event.target.value)}
        />
        <Input
          label={t("transactions.filters.to")}
          type="date"
          value={to}
          onChange={(event) => setPeriod("to", event.target.value)}
        />
      </div>

      {isValid ? (
        <QueryState query={query}>
          {({ period, previousPeriod, items }) => (
            <div className="stack">
              <p className={styles.compared}>
                {t("insights.compared", {
                  from: date(previousPeriod.from),
                  to: date(previousPeriod.to),
                })}
              </p>
              {items.length ? (
                <>
                  <p className={styles.summary}>{t("insights.summary", { count: items.length })}</p>
                  {items.map((insight) => (
                    <InsightCard
                      key={insight.params.categoryId}
                      insight={insight}
                      period={period}
                    />
                  ))}
                </>
              ) : (
                <p>
                  {t("insights.empty", {
                    percent: INSIGHT_THRESHOLDS.minIncreasePercent,
                    amount: money(INSIGHT_THRESHOLDS.minIncreaseCents, currency),
                  })}
                </p>
              )}
            </div>
          )}
        </QueryState>
      ) : (
        <p role="alert" className={styles.alert}>
          {t(
            !from || !to
              ? "transactions.errors.date"
              : from > to
                ? "transactions.filters.periodBackwards"
                : "errors.VALIDATION_ERROR",
          )}
        </p>
      )}
    </section>
  );
}
