import { setBudgetRequestSchema, type Month } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { setBudget, type BudgetRow } from "../../lib/budgets-api";
import { errorKey } from "../../lib/error-key";
import { useSession } from "../../lib/session";
import { useCategoryName } from "../categories/use-categories";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { MoneyInput } from "../ui/MoneyInput";
import styles from "./Budgets.module.css";

export const budgetsKey = (month: Month) => ["budgets", month] as const;

const BADGES = { nearLimit: "warning", exceeded: "negative" } as const;

interface BudgetCardProps {
  row: BudgetRow;
  month: Month;
}

/** Consumption of one category, with its limit editable in place. */
export function BudgetCard({ row, month }: BudgetCardProps) {
  const { t } = useTranslation();
  const { money } = useFormatters();
  const currency = useSession().data?.currency;
  const name = useCategoryName()(row.category);
  const [isEditing, setEditing] = useState(false);
  const { limitCents, spentCents, remainingCents, percent, state } = row;

  const warning = state === "nearLimit" || state === "exceeded" ? state : null;

  return (
    <li>
      <Card className={styles.card}>
        <div className={styles.header}>
          <h2 className={styles.name}>
            {row.category.archivedAt ? t("categories.archivedName", { name }) : name}
          </h2>
          {warning ? <Badge tone={BADGES[warning]}>{t(`budgets.state.${warning}`)}</Badge> : null}
        </div>

        {limitCents !== null && percent !== null && remainingCents !== null ? (
          <>
            <div
              role="progressbar"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(percent, 100)}
              aria-valuetext={t("budgets.percentUsed", { percent })}
              className={styles.track}
            >
              <div
                className={`${styles.fill} ${styles[state]}`}
                style={{ width: `${Math.min(percent, 100)}%` }}
              />
            </div>
            <p className={`num ${styles.figures}`}>
              <span>
                {t("budgets.spentOf", {
                  spent: money(spentCents, currency),
                  limit: money(limitCents, currency),
                })}
              </span>
              <span className={remainingCents < 0 ? styles.over : styles.muted}>
                {remainingCents < 0
                  ? t("budgets.over", { amount: money(-remainingCents, currency) })
                  : t("budgets.left", { amount: money(remainingCents, currency) })}
              </span>
            </p>
          </>
        ) : (
          <p className={`num ${styles.muted}`}>
            {t("budgets.noLimit", { spent: money(spentCents, currency) })}
          </p>
        )}

        {isEditing ? (
          <EditLimit row={row} name={name} month={month} onDone={() => setEditing(false)} />
        ) : (
          <div>
            <Button
              variant="secondary"
              aria-label={t(
                limitCents === null ? "budgets.setLimitName" : "budgets.editLimitName",
                {
                  name,
                },
              )}
              onClick={() => setEditing(true)}
            >
              {t(limitCents === null ? "budgets.setLimit" : "budgets.editLimit")}
            </Button>
          </div>
        )}
      </Card>
    </li>
  );
}

interface EditLimitProps {
  row: BudgetRow;
  name: string;
  month: Month;
  onDone: () => void;
}

function EditLimit({ row, name, month, onDone }: EditLimitProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const currency = useSession().data?.currency ?? "BRL";
  const [limitCents, setLimitCents] = useState(row.limitCents ?? 0);
  const [isInvalid, setInvalid] = useState(false);
  const mutation = useMutation({
    mutationFn: () => setBudget(row.categoryId, month, { limitCents }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: budgetsKey(month) });
      onDone();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const isValid = setBudgetRequestSchema.safeParse({ limitCents }).success;
    setInvalid(!isValid);
    if (isValid && !mutation.isPending) mutation.mutate();
  };

  return (
    <form noValidate className={styles.edit} onSubmit={submit}>
      <MoneyInput
        autoFocus
        label={t("budgets.limitOf", { name })}
        currency={currency}
        value={limitCents}
        error={isInvalid ? t("budgets.errors.limit") : undefined}
        onChange={setLimitCents}
      />
      <Button type="submit" disabled={mutation.isPending}>
        {t("common.save")}
      </Button>
      <Button variant="secondary" onClick={onDone}>
        {t("common.cancel")}
      </Button>
      {mutation.error ? (
        <p role="alert" className={styles.alert}>
          {t(errorKey(mutation.error))}
        </p>
      ) : null}
    </form>
  );
}
