import { zodResolver } from "@hookform/resolvers/zod";
import {
  createRecurringRuleRequestSchema,
  DESCRIPTION_MAX_LENGTH,
  RECURRENCE_FREQUENCIES,
  TRANSACTION_TYPES,
  type CreateRecurringRuleRequest,
} from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { today } from "../../lib/calendar";
import { errorKey } from "../../lib/error-key";
import { createRule, deleteRule, updateRule, type RecurringRule } from "../../lib/recurring-api";
import { useSession } from "../../lib/session";
import { categoriesKey, useCategories, useCategoryName } from "../categories/use-categories";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import { Select } from "../ui/Select";
import styles from "./Recurring.module.css";

export const recurringKey = ["recurring"] as const;

export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export type Weekday = (typeof WEEKDAYS)[number];

const valuesOf = (rule?: RecurringRule): CreateRecurringRuleRequest => ({
  type: rule?.type ?? "expense",
  amountCents: rule?.amountCents ?? 0,
  categoryId: rule?.categoryId ?? "",
  description: rule?.description ?? "",
  frequency: rule?.frequency ?? "monthly",
  dueDay: rule?.dueDay ?? 1,
  startDate: rule?.startDate ?? today(),
  endDate: rule?.endDate ?? null,
});

interface RuleFormProps {
  /** Absent when creating. */
  rule?: RecurringRule;
  onClose: () => void;
}

export function RuleForm({ rule, onClose }: RuleFormProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const categories = useCategories();
  const categoryName = useCategoryName();
  const currency = useSession().data?.currency ?? "BRL";
  const [isConfirmingDelete, setConfirmingDelete] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createRecurringRuleRequestSchema),
    defaultValues: valuesOf(rule),
  });

  const frequency = watch("frequency");
  const dueDay = watch("dueDay");
  // The due day of a weekly rule is a weekday, so a day of the month would not fit.
  useEffect(() => {
    if (frequency === "weekly" && dueDay > 7) setValue("dueDay", 1);
  }, [frequency, dueDay, setValue]);

  const finish = async () => {
    await queryClient.invalidateQueries({ queryKey: recurringKey });
    onClose();
  };
  // Another tab may have archived the category or deleted the rule.
  const recover = () => {
    void queryClient.invalidateQueries({ queryKey: categoriesKey });
    void queryClient.invalidateQueries({ queryKey: recurringKey });
  };

  const save = useMutation({
    mutationFn: (values: CreateRecurringRuleRequest) =>
      rule ? updateRule(rule.id, values) : createRule(values),
    onSuccess: finish,
    onError: recover,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteRule(id),
    onSuccess: finish,
    onError: recover,
  });
  const isPending = save.isPending || remove.isPending;
  const error = save.error ?? remove.error ?? categories.error;

  // Archived categories are only offered to the rule that already has one.
  const options = (categories.data ?? []).filter(
    (category) => !category.archivedAt || category.id === rule?.categoryId,
  );

  return (
    <Modal
      title={t(rule ? "recurring.form.editTitle" : "recurring.form.createTitle")}
      onClose={onClose}
    >
      <form className="stack" noValidate onSubmit={handleSubmit((values) => save.mutate(values))}>
        {error ? (
          <p role="alert" className={styles.alert}>
            {t(errorKey(error))}
          </p>
        ) : null}
        <div className={styles.pair}>
          <Select label={t("transactions.fields.type")} {...register("type")}>
            {TRANSACTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`transactions.type.${type}`)}
              </option>
            ))}
          </Select>
          <Select label={t("recurring.fields.frequency")} {...register("frequency")}>
            {RECURRENCE_FREQUENCIES.map((value) => (
              <option key={value} value={value}>
                {t(`recurring.frequency.${value}`)}
              </option>
            ))}
          </Select>
        </div>
        <Controller
          control={control}
          name="amountCents"
          render={({ field }) => (
            <MoneyInput
              label={t("transactions.fields.amount")}
              currency={currency}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              error={errors.amountCents ? t("transactions.errors.amount") : undefined}
            />
          )}
        />
        {frequency === "weekly" ? (
          <Select
            label={t("recurring.fields.weekday")}
            {...register("dueDay", { valueAsNumber: true })}
          >
            {WEEKDAYS.map((day) => (
              <option key={day} value={day}>
                {t(`recurring.weekdays.${day}`)}
              </option>
            ))}
          </Select>
        ) : (
          <Input
            label={t("recurring.fields.dueDay")}
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            error={errors.dueDay ? t("recurring.errors.dueDay") : undefined}
            {...register("dueDay", { valueAsNumber: true })}
          />
        )}
        <div className={styles.pair}>
          <Input
            label={t("recurring.fields.startDate")}
            type="date"
            error={errors.startDate ? t("transactions.errors.date") : undefined}
            {...register("startDate")}
          />
          <Input
            label={t("recurring.fields.endDate")}
            type="date"
            hint={t("recurring.form.endHint")}
            error={errors.endDate ? t("recurring.errors.endDate") : undefined}
            {...register("endDate", { setValueAs: (value: string) => value || null })}
          />
        </div>
        {/* Keyed so the saved category is selected once the options arrive. */}
        <Select
          key={options.length}
          label={t("transactions.fields.category")}
          error={errors.categoryId ? t("transactions.errors.category") : undefined}
          {...register("categoryId")}
        >
          <option value="">{t("transactions.form.chooseCategory")}</option>
          {options.map((category) => (
            <option key={category.id} value={category.id}>
              {category.archivedAt
                ? t("categories.archivedName", { name: categoryName(category) })
                : categoryName(category)}
            </option>
          ))}
        </Select>
        <Input
          label={t("transactions.fields.description")}
          maxLength={DESCRIPTION_MAX_LENGTH}
          error={errors.description ? t("transactions.errors.description") : undefined}
          {...register("description")}
        />

        {isConfirmingDelete && rule ? (
          <div className={styles.confirm}>
            <p>{t("recurring.form.confirmDelete")}</p>
            <div className={styles.formActions}>
              <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>
                {t("common.cancel")}
              </Button>
              <Button disabled={isPending} onClick={() => remove.mutate(rule.id)}>
                {t("transactions.form.confirmDeleteYes")}
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.formActions}>
            {rule ? (
              <Button
                variant="ghost"
                className={styles.delete}
                onClick={() => setConfirmingDelete(true)}
              >
                {t("common.delete")}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {t("common.save")}
            </Button>
          </div>
        )}
      </form>
    </Modal>
  );
}
