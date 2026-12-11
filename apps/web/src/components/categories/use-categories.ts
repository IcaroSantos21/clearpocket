import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { listCategories, type Category } from "../../lib/categories-api";

export const categoriesKey = ["categories"] as const;

export const useCategories = () => useQuery({ queryKey: categoriesKey, queryFn: listCategories });

/** System categories are translated; custom ones are shown as the user typed them. */
export const useCategoryName = () => {
  const { t } = useTranslation();
  return (category: Category | undefined) => {
    if (!category) return "";
    return category.key ? t(`categories.system.${category.key}`) : (category.name ?? "");
  };
};
