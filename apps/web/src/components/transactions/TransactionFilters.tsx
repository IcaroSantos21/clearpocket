import { TRANSACTION_STATUSES, TRANSACTION_TYPES } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import { useCategories, useCategoryName } from "../categories/use-categories";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import styles from "./Transactions.module.css";

interface TransactionFiltersProps {
  params: URLSearchParams;
  onChange: (name: string, value: string) => void;
  onClear: () => void;
}

export function TransactionFilters({ params, onChange, onClear }: TransactionFiltersProps) {
  const { t } = useTranslation();
  const categories = useCategories();
  const categoryName = useCategoryName();

  const field = (name: string) => ({
    value: params.get(name) ?? "",
    onChange: (event: { target: { value: string } }) => onChange(name, event.target.value),
  });

  return (
    <Card>
      <form
        role="search"
        aria-label={t("transactions.filters.label")}
        className={styles.filters}
        onSubmit={(event) => event.preventDefault()}
      >
        <Input type="date" label={t("transactions.filters.from")} {...field("from")} />
        <Input type="date" label={t("transactions.filters.to")} {...field("to")} />
        <Select label={t("transactions.fields.category")} {...field("categoryId")}>
          <option value="">{t("transactions.filters.allCategories")}</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.archivedAt
                ? t("categories.archivedName", { name: categoryName(category) })
                : categoryName(category)}
            </option>
          ))}
        </Select>
        <Select label={t("transactions.fields.type")} {...field("type")}>
          <option value="">{t("transactions.filters.allTypes")}</option>
          {TRANSACTION_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`transactions.type.${type}`)}
            </option>
          ))}
        </Select>
        <Select label={t("transactions.fields.status")} {...field("status")}>
          <option value="">{t("transactions.filters.allStatuses")}</option>
          {TRANSACTION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(`transactions.status.${status}`)}
            </option>
          ))}
        </Select>
        <Button variant="ghost" className={styles.clear} onClick={onClear}>
          {t("transactions.filters.clear")}
        </Button>
      </form>
    </Card>
  );
}
