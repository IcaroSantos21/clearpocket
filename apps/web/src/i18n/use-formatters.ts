import { useTranslation } from "react-i18next";
import { formatDate, formatMoney, formatMonth, formatMonthName } from "./format";

export function useFormatters() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "en";

  return {
    money: (amountCents: number, currency?: string) => formatMoney(amountCents, locale, currency),
    date: (isoDate: string) => formatDate(isoDate, locale),
    month: (month: string) => formatMonth(month, locale),
    monthName: (isoDate: string) => formatMonthName(isoDate, locale),
  };
}
