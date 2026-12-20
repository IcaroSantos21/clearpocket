import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCategories, useCategoryName } from "../components/categories/use-categories";
import { OccurrenceForm } from "../components/recurring/OccurrenceForm";
import styles from "../components/recurring/Recurring.module.css";
import { PostOccurrenceForm } from "../components/recurring/PostOccurrenceForm";
import { RuleForm, recurringKey, type Weekday } from "../components/recurring/RuleForm";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { useFormatters } from "../i18n/use-formatters";
import { addDays, today } from "../lib/calendar";
import { errorKey } from "../lib/error-key";
import {
  listOccurrences,
  listRules,
  updateOccurrence,
  type Occurrence,
  type RecurringRule,
} from "../lib/recurring-api";
import { useSession } from "../lib/session";

/** How far ahead the upcoming occurrences go. */
const UPCOMING_DAYS = 90;

export function RecurringPage() {
  const { t } = useTranslation();
  const { money, date, monthName } = useFormatters();
  const queryClient = useQueryClient();
  const currency = useSession().data?.currency;
  const categories = useCategories();
  const categoryName = useCategoryName();
  const [editingRule, setEditingRule] = useState<RecurringRule | "new" | null>(null);
  const [editingOccurrence, setEditingOccurrence] = useState<Occurrence | null>(null);
  const [posting, setPosting] = useState<Occurrence | null>(null);

  const from = today();
  const to = addDays(from, UPCOMING_DAYS);
  const rules = useQuery({ queryKey: [...recurringKey, "rules"], queryFn: listRules });
  const upcoming = useQuery({
    queryKey: [...recurringKey, "occurrences", from, to],
    queryFn: () => listOccurrences(from, to),
  });
  const skip = useMutation({
    mutationFn: (occurrence: Occurrence) =>
      updateOccurrence(occurrence.ruleId, occurrence.originalDate, { skipped: true }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: recurringKey }),
  });

  const nameOf = (id: string) =>
    categoryName(categories.data?.find((category) => category.id === id));
  const ruleName = (rule: { description: string; categoryId: string }) =>
    rule.description || nameOf(rule.categoryId);

  // The sign says the direction, so color is not the only cue.
  const amount = (item: { type: "income" | "expense"; amountCents: number }) => (
    <span className={`num ${styles.amount} ${styles[item.type]}`}>
      {item.type === "income" ? "+" : "−"}
      {money(item.amountCents, currency)}
    </span>
  );
  const typeBadge = (type: "income" | "expense") => (
    <Badge tone={type === "income" ? "positive" : "negative"}>
      {t(`transactions.type.${type}`)}
    </Badge>
  );

  const summary = (rule: RecurringRule) => {
    if (rule.frequency === "weekly") {
      return t("recurring.summary.weekly", {
        weekday: t(`recurring.weekdays.${rule.dueDay as Weekday}`),
      });
    }
    if (rule.frequency === "yearly") {
      return t("recurring.summary.yearly", { day: rule.dueDay, month: monthName(rule.startDate) });
    }
    return t("recurring.summary.monthly", { day: rule.dueDay });
  };

  const failure = rules.error ?? upcoming.error ?? skip.error;

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("recurring.title")}</h1>
        <Button onClick={() => setEditingRule("new")}>{t("recurring.new")}</Button>
      </div>

      {failure ? (
        <div className="stack">
          <p role="alert" className={styles.alert}>
            {t(errorKey(failure))}
          </p>
          {rules.error || upcoming.error ? (
            <div>
              <Button
                variant="secondary"
                onClick={() => {
                  void rules.refetch();
                  void upcoming.refetch();
                }}
              >
                {t("common.retry")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <section aria-labelledby="recurring-upcoming">
        <Card className={styles.section}>
          <h2 id="recurring-upcoming" className={styles.heading}>
            {t("recurring.upcoming.title", { days: UPCOMING_DAYS })}
          </h2>
          {!upcoming.data && !upcoming.error ? <p role="status">{t("common.loading")}</p> : null}
          {upcoming.data?.length === 0 ? <p>{t("recurring.upcoming.empty")}</p> : null}
          {upcoming.data?.length ? (
            <ul className={styles.list}>
              {upcoming.data.map((item) => {
                const name = ruleName(item);
                return (
                  <li key={`${item.ruleId}-${item.originalDate}`} className={styles.item}>
                    <div className={styles.main}>
                      <span className={styles.name}>{name}</span>
                      {typeBadge(item.type)}
                      {item.edited ? (
                        <Badge tone="warning">{t("recurring.upcoming.edited")}</Badge>
                      ) : null}
                    </div>
                    {amount(item)}
                    <span className={styles.meta}>
                      {date(item.date)} · {nameOf(item.categoryId)}
                    </span>
                    <div className={styles.actions}>
                      <Button
                        variant="ghost"
                        aria-label={t("recurring.post.actionName", { name })}
                        onClick={() => setPosting(item)}
                      >
                        {t("recurring.post.action")}
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={t("recurring.upcoming.editName", { name })}
                        onClick={() => setEditingOccurrence(item)}
                      >
                        {t("common.edit")}
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={t("recurring.upcoming.skipName", { name })}
                        disabled={skip.isPending}
                        onClick={() => skip.mutate(item)}
                      >
                        {t("recurring.upcoming.skip")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </Card>
      </section>

      <section aria-labelledby="recurring-rules">
        <Card className={styles.section}>
          <h2 id="recurring-rules" className={styles.heading}>
            {t("recurring.rules.title")}
          </h2>
          {!rules.data && !rules.error ? <p role="status">{t("common.loading")}</p> : null}
          {rules.data?.length === 0 ? <p>{t("recurring.rules.empty")}</p> : null}
          {rules.data?.length ? (
            <ul className={styles.list}>
              {rules.data.map((rule) => {
                const name = ruleName(rule);
                const isEnded = rule.endDate !== null && rule.endDate < from;
                return (
                  <li key={rule.id} className={styles.item}>
                    <div className={styles.main}>
                      <span className={styles.name}>{name}</span>
                      {typeBadge(rule.type)}
                      {isEnded ? <Badge>{t("recurring.rules.ended")}</Badge> : null}
                    </div>
                    {amount(rule)}
                    <span className={styles.meta}>
                      {summary(rule)}
                      {rule.endDate && !isEnded
                        ? ` · ${t("recurring.rules.endsOn", { date: date(rule.endDate) })}`
                        : ""}
                    </span>
                    <div className={styles.actions}>
                      <Button
                        variant="ghost"
                        aria-label={t("recurring.rules.editName", { name })}
                        onClick={() => setEditingRule(rule)}
                      >
                        {t("common.edit")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </Card>
      </section>

      {posting ? (
        <PostOccurrenceForm
          occurrence={{ ...posting, name: ruleName(posting) }}
          onClose={() => setPosting(null)}
        />
      ) : null}
      {editingRule ? (
        <RuleForm
          rule={editingRule === "new" ? undefined : editingRule}
          onClose={() => setEditingRule(null)}
        />
      ) : null}
      {editingOccurrence ? (
        <OccurrenceForm occurrence={editingOccurrence} onClose={() => setEditingOccurrence(null)} />
      ) : null}
    </section>
  );
}
