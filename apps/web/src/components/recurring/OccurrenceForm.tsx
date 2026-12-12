import {
  amountCentsSchema,
  isoDateSchema,
  type UpdateOccurrenceRequest,
} from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorKey } from "../../lib/error-key";
import { updateOccurrence, type Occurrence } from "../../lib/recurring-api";
import { useSession } from "../../lib/session";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import styles from "./Recurring.module.css";
import { recurringKey } from "./RuleForm";

interface OccurrenceFormProps {
  occurrence: Occurrence;
  onClose: () => void;
}

/** Changes this occurrence only; the rule and the others stay as they are. */
export function OccurrenceForm({ occurrence, onClose }: OccurrenceFormProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const currency = useSession().data?.currency ?? "BRL";
  const [amountCents, setAmountCents] = useState(occurrence.amountCents);
  const [date, setDate] = useState(occurrence.date);
  const [invalid, setInvalid] = useState<"amount" | "date" | null>(null);

  const save = useMutation({
    mutationFn: (changes: UpdateOccurrenceRequest) =>
      updateOccurrence(occurrence.ruleId, occurrence.originalDate, changes),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: recurringKey });
      onClose();
    },
    // The rule may have changed in another tab.
    onError: () => void queryClient.invalidateQueries({ queryKey: recurringKey }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!amountCentsSchema.safeParse(amountCents).success) return setInvalid("amount");
    if (!isoDateSchema.safeParse(date).success) return setInvalid("date");
    setInvalid(null);

    // Only what changed, so an untouched field keeps following the rule.
    const changes: UpdateOccurrenceRequest = {};
    if (amountCents !== occurrence.amountCents) changes.amountCents = amountCents;
    if (date !== occurrence.date) changes.date = date;
    if (Object.keys(changes).length === 0) return onClose();
    save.mutate(changes);
  };

  return (
    <Modal title={t("recurring.occurrence.editTitle")} onClose={onClose}>
      <form className="stack" noValidate onSubmit={submit}>
        <p>{t("recurring.occurrence.onlyThis")}</p>
        {save.error ? (
          <p role="alert" className={styles.alert}>
            {t(errorKey(save.error))}
          </p>
        ) : null}
        <MoneyInput
          label={t("transactions.fields.amount")}
          currency={currency}
          value={amountCents}
          onChange={setAmountCents}
          error={invalid === "amount" ? t("transactions.errors.amount") : undefined}
        />
        <Input
          label={t("transactions.fields.date")}
          type="date"
          value={date}
          error={invalid === "date" ? t("transactions.errors.date") : undefined}
          onChange={(event) => setDate(event.target.value)}
        />
        <div className={styles.formActions}>
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
