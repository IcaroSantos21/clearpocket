import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { errorKey } from "../../lib/error-key";
import { Button } from "../ui/Button";
import styles from "./Dashboard.module.css";

interface Props<Data> {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}

/** Loading, failure with a retry, or the content, so one card failing leaves the others up. */
export function QueryState<Data>({ query, children }: Props<Data>) {
  const { t } = useTranslation();

  if (query.data !== undefined) return children(query.data);
  if (!query.error) return <p role="status">{t("common.loading")}</p>;
  return (
    <div className={styles.failure}>
      <p role="alert">{t(errorKey(query.error))}</p>
      <Button variant="secondary" onClick={() => void query.refetch()}>
        {t("common.retry")}
      </Button>
    </div>
  );
}
