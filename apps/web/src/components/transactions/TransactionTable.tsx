import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useSession } from "../../lib/session";
import type { Transaction } from "../../lib/transactions-api";
import { useCategories, useCategoryName } from "../categories/use-categories";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import styles from "./Transactions.module.css";

interface TransactionTableProps {
  items: Transaction[];
  onEdit: (transaction: Transaction) => void;
}

/** A table on wide screens and one card per row on narrow ones. */
export function TransactionTable({ items, onEdit }: TransactionTableProps) {
  const { t } = useTranslation();
  const { money, date } = useFormatters();
  const currency = useSession().data?.currency;
  const categories = useCategories();
  const categoryName = useCategoryName();
  const nameOf = (id: string) => categoryName(categories.data?.find((item) => item.id === id));

  // The roles are explicit because the card layout changes `display`, which can drop them.
  return (
    <table role="table" className={styles.table}>
      <caption className="visually-hidden">{t("transactions.title")}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader">{t("transactions.fields.date")}</th>
          <th role="columnheader">{t("transactions.fields.description")}</th>
          <th role="columnheader">{t("transactions.fields.category")}</th>
          <th role="columnheader">{t("transactions.fields.status")}</th>
          <th role="columnheader" className={styles.amount}>
            {t("transactions.fields.amount")}
          </th>
          <th role="columnheader">
            <span className="visually-hidden">{t("common.actions")}</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {items.map((item) => (
          <tr role="row" key={item.id}>
            <td role="cell" className={styles.date}>
              {date(item.date)}
            </td>
            <td role="cell" className={styles.description}>
              {item.description || "—"}
            </td>
            <td role="cell" className={styles.category}>
              {nameOf(item.categoryId)}
            </td>
            <td role="cell" className={styles.status}>
              <Badge tone={item.status === "planned" ? "warning" : "neutral"}>
                {t(`transactions.status.${item.status}`)}
              </Badge>
            </td>
            {/* The sign says the direction, so color is not the only cue. */}
            <td role="cell" className={`num ${styles.amount} ${styles[item.type]}`}>
              {item.type === "income" ? "+" : "−"}
              {money(item.amountCents, currency)}
            </td>
            <td role="cell" className={styles.edit}>
              <Button
                variant="ghost"
                aria-label={t("transactions.edit", {
                  name: item.description || nameOf(item.categoryId),
                })}
                onClick={() => onEdit(item)}
              >
                {t("common.edit")}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
