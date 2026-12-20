import { amountCentsSchema, isoDateSchema, type PostOccurrenceRequest } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { today } from "../../lib/calendar";
import { errorKey } from "../../lib/error-key";
import { postOccurrence } from "../../lib/recurring-api";
import { useSession } from "../../lib/session";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import styles from "./Recurring.module.css";

export interface PostableOccurrence {
  ruleId: string;
  originalDate: string;
  date: string;
  amountCents: number;
  /** What the screen calls it. */
  name: string;
}

interface Props {
  occurrence: PostableOccurrence;
  onClose: () => void;
}

/** Records one occurrence as a posted transaction, after its amount and date are confirmed. */
export function PostOccurrenceForm({ occurrence, onClose }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const currency = useSession().data?.currency ?? "BRL";
  const [amountCents, setAmountCents] = useState(occurrence.amountCents);
  // Posting ahead of the due date usually means it was paid today.
  const [date, setDate] = useState(() => (occurrence.date > today() ? today() : occurrence.date));
  const [invalid, setInvalid] = useState<"amount" | "date" | null>(null);

  const save = useMutation({
    mutationFn: (confirmed: PostOccurrenceRequest) =>
      postOccurrence(occurrence.ruleId, occurrence.originalDate, confirmed),
    onSuccess: async () => {
      // It changes the recurring items, the balance, the transactions and the budgets.
      await queryClient.invalidateQueries();
      onClose();
    },
    // It may have been posted or skipped in another tab.
    onError: () => void queryClient.invalidateQueries(),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!amountCentsSchema.safeParse(amountCents).success) return setInvalid("amount");
    if (!isoDateSchema.safeParse(date).success) return setInvalid("date");
    setInvalid(null);
    save.mutate({ amountCents, date });
  };

  return (
    <Modal title={t("recurring.post.title")} onClose={onClose}>
      <form className="stack" noValidate onSubmit={submit}>
        <p>
          <strong>{occurrence.name}</strong>
        </p>
        <p>{t("recurring.post.hint")}</p>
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
            {t("recurring.post.action")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
