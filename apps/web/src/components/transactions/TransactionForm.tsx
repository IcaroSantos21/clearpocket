import { zodResolver } from "@hookform/resolvers/zod";
import {
  createTransactionRequestSchema,
  DESCRIPTION_MAX_LENGTH,
  TRANSACTION_STATUSES,
  TRANSACTION_TYPES,
  type CreateTransactionRequest,
} from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { errorKey } from "../../lib/error-key";
import { useSession } from "../../lib/session";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
  type Transaction,
} from "../../lib/transactions-api";
import { categoriesKey, useCategories, useCategoryName } from "../categories/use-categories";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Modal } from "../ui/Modal";
import { MoneyInput } from "../ui/MoneyInput";
import { Select } from "../ui/Select";
import styles from "./Transactions.module.css";

// The date where the user is, not in UTC.
const today = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const valuesOf = (transaction?: Transaction): CreateTransactionRequest => ({
  type: transaction?.type ?? "expense",
  status: transaction?.status ?? "posted",
  amountCents: transaction?.amountCents ?? 0,
  date: transaction?.date ?? today(),
  categoryId: transaction?.categoryId ?? "",
  description: transaction?.description ?? "",
});

interface TransactionFormProps {
  /** Absent when creating. */
  transaction?: Transaction;
  onClose: () => void;
}

export function TransactionForm({ transaction, onClose }: TransactionFormProps) {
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
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createTransactionRequestSchema),
    defaultValues: valuesOf(transaction),
  });

  const reload = () => queryClient.invalidateQueries({ queryKey: ["transactions"] });
  const finish = async () => {
    await reload();
    onClose();
  };
  // Another tab may have archived the category or deleted the transaction.
  const recover = () => {
    void queryClient.invalidateQueries({ queryKey: categoriesKey });
    void reload();
  };

  const save = useMutation({
    mutationFn: (values: CreateTransactionRequest) =>
      transaction ? updateTransaction(transaction.id, values) : createTransaction(values),
    onSuccess: finish,
    onError: recover,
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: finish,
    onError: recover,
  });
  const isPending = save.isPending || remove.isPending;
  const error = save.error ?? remove.error ?? categories.error;

  // Archived categories are only offered to the transaction that already has one.
  const options = (categories.data ?? []).filter(
    (category) => !category.archivedAt || category.id === transaction?.categoryId,
  );

  return (
    <Modal
      title={t(transaction ? "transactions.form.editTitle" : "transactions.form.createTitle")}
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
          <Select label={t("transactions.fields.status")} {...register("status")}>
            {TRANSACTION_STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`transactions.status.${status}`)}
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
        <Input
          label={t("transactions.fields.date")}
          type="date"
          error={errors.date ? t("transactions.errors.date") : undefined}
          {...register("date")}
        />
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

        {isConfirmingDelete && transaction ? (
          <div className={styles.confirm}>
            <p>{t("transactions.form.confirmDelete")}</p>
            <div className={styles.actions}>
              <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>
                {t("common.cancel")}
              </Button>
              <Button disabled={isPending} onClick={() => remove.mutate(transaction.id)}>
                {t("transactions.form.confirmDeleteYes")}
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.actions}>
            {transaction ? (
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
