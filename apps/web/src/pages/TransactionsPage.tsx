import { isoDateSchema, listTransactionsQuerySchema } from "@clearpocket/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { TransactionFilters } from "../components/transactions/TransactionFilters";
import { TransactionForm } from "../components/transactions/TransactionForm";
import styles from "../components/transactions/Transactions.module.css";
import { TransactionTable } from "../components/transactions/TransactionTable";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { errorKey } from "../lib/error-key";
import { listTransactions, type Transaction } from "../lib/transactions-api";

const isDate = (value: string | null): value is string => isoDateSchema.safeParse(value).success;

export function TransactionsPage() {
  const { t } = useTranslation();
  // The filters live in the address, so reload, back and a shared link keep them.
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Transaction | "new" | null>(null);

  const [from, to] = [params.get("from"), params.get("to")];
  const isPeriodBackwards = isDate(from) && isDate(to) && to < from;
  // An address typed by hand may not make sense; then it is ignored.
  const isValid = listTransactionsQuerySchema.safeParse(Object.fromEntries(params)).success;
  const query = isValid ? params : new URLSearchParams();
  const isFiltered = [...query.keys()].some((key) => key !== "page" && key !== "pageSize");

  const { data, error, isPlaceholderData, refetch } = useQuery({
    queryKey: ["transactions", query.toString()],
    queryFn: () => listTransactions(query),
    enabled: !isPeriodBackwards,
    placeholderData: keepPreviousData,
  });
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const goTo = (page: number, { replace = false } = {}) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (page > 1) next.set("page", String(page));
        else next.delete("page");
        return next;
      },
      { replace },
    );

  const setFilter = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(name, value);
        else next.delete(name);
        next.delete("page");
        return next;
      },
      { replace: true },
    );

  // Deleting the only item of the last page leaves the address past the end.
  const isPastTheEnd = data !== undefined && data.items.length === 0 && data.total > 0;
  useEffect(() => {
    if (isPastTheEnd && !isPlaceholderData) goTo(pageCount, { replace: true });
  });

  const content = () => {
    if (isPeriodBackwards) {
      return (
        <p role="alert" className={styles.alert}>
          {t("transactions.filters.periodBackwards")}
        </p>
      );
    }
    if (error) {
      return (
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
      );
    }
    if (!data) return <p role="status">{t("common.loading")}</p>;
    if (data.total === 0) {
      return <p>{t(isFiltered ? "transactions.noMatches" : "transactions.empty")}</p>;
    }
    return <TransactionTable items={data.items} onEdit={setEditing} />;
  };

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("transactions.title")}</h1>
        <Button onClick={() => setEditing("new")}>{t("transactions.new")}</Button>
      </div>
      <TransactionFilters params={params} onChange={setFilter} onClear={() => setParams({})} />
      <Card aria-busy={isPlaceholderData}>{content()}</Card>
      {data && pageCount > 1 && !error && !isPeriodBackwards ? (
        <nav className={styles.pager} aria-label={t("transactions.pagination.label")}>
          <Button
            variant="secondary"
            disabled={data.page <= 1 || isPlaceholderData}
            onClick={() => goTo(data.page - 1)}
          >
            {t("transactions.pagination.previous")}
          </Button>
          <span>
            {t("transactions.pagination.position", { page: data.page, total: pageCount })}
          </span>
          <Button
            variant="secondary"
            disabled={data.page >= pageCount || isPlaceholderData}
            onClick={() => goTo(data.page + 1)}
          >
            {t("transactions.pagination.next")}
          </Button>
        </nav>
      ) : null}
      {editing ? (
        <TransactionForm
          transaction={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </section>
  );
}
