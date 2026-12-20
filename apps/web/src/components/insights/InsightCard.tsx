import type { Insight } from "@clearpocket/shared";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import { useCategories, useCategoryName } from "../categories/use-categories";
import { Card } from "../ui/Card";
import styles from "./Insights.module.css";

interface Props {
  insight: Insight;
  period: { from: string; to: string };
}

export function InsightCard({ insight: { code, params }, period }: Props) {
  const { t } = useTranslation();
  const { money, date } = useFormatters();
  const currency = useSession().data?.currency;
  const categories = useCategories();
  const categoryName = useCategoryName();
  const id = useId();
  const name = categoryName(categories.data?.find((item) => item.id === params.categoryId));
  const search = new URLSearchParams({
    categoryId: params.categoryId,
    type: "expense",
    status: "posted",
    ...period,
  });

  return (
    <section aria-labelledby={id}>
      <Card className={styles.card}>
        <h2 id={id} className={styles.category}>
          {name}
        </h2>
        <p className={styles.message}>
          {t(`insights.message.${code}`, {
            increase: money(params.increaseCents, currency),
            percent: params.percent ?? 0,
            current: money(params.currentCents, currency),
            previous: money(params.previousCents, currency),
          })}
        </p>
        <h3 className={styles.behind}>
          {t("insights.behind", { count: params.topTransactions.length })}
        </h3>
        <ul className={styles.list}>
          {params.topTransactions.map((item) => (
            <li key={item.id}>
              <span className={styles.name}>{item.description || name}</span>
              <span className={styles.date}>{date(item.date)}</span>
              <span className={`num ${styles.amount}`}>{money(item.amountCents, currency)}</span>
            </li>
          ))}
        </ul>
        <Link className={styles.all} to={`/transactions?${search}`}>
          {t("insights.seeAll", { name })}
        </Link>
      </Card>
    </section>
  );
}
