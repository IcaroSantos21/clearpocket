import type { ProjectionAssumption } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import { useFormatters } from "../../i18n/use-formatters";
import { useCategories, useCategoryName } from "../categories/use-categories";
import { Card } from "../ui/Card";
import styles from "./Projection.module.css";

export function Assumptions({ assumptions }: { assumptions: ProjectionAssumption[] }) {
  const { t, i18n } = useTranslation();
  const { date } = useFormatters();
  const categories = useCategories();
  const categoryName = useCategoryName();

  const sentence = (assumption: ProjectionAssumption) => {
    switch (assumption.code) {
      case "WINDOW": {
        const { from, to, days } = assumption.params;
        return t("projection.assumption.WINDOW", {
          from: date(from),
          to: date(to),
          count: days,
        });
      }
      case "RECURRING_RULES_INCLUDED": {
        const names = assumption.params.rules.map(
          ({ description, categoryId }) =>
            description || categoryName(categories.data?.find((item) => item.id === categoryId)),
        );
        return t("projection.assumption.RECURRING_RULES_INCLUDED", {
          names: new Intl.ListFormat(i18n.resolvedLanguage, { type: "unit" }).format(names),
        });
      }
      case "PLANNED_TRANSACTIONS_INCLUDED":
        return t("projection.assumption.PLANNED_TRANSACTIONS_INCLUDED", {
          count: assumption.params.count,
        });
      case "OVERDUE_APPLIED_TODAY":
        return t("projection.assumption.OVERDUE_APPLIED_TODAY", {
          count: assumption.params.count,
        });
      case "UNREGISTERED_BILLS_EXCLUDED":
        return t("projection.assumption.UNREGISTERED_BILLS_EXCLUDED");
    }
  };

  return (
    <section aria-labelledby="projection-assumptions">
      <Card className={styles.assumptions}>
        <h2 id="projection-assumptions" className={styles.heading}>
          {t("projection.assumptions")}
        </h2>
        <ul>
          {assumptions.map((assumption) => (
            <li key={assumption.code}>{sentence(assumption)}</li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
