import { useTranslation } from "react-i18next";
import {
  formatCompactNumber,
  formatDate,
  formatMoney,
  formatMonth,
  formatMonthName,
  formatShortMonth,
} from "./format";

export function useFormatters() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? "en";

  return {
    money: (amountCents: number, currency?: string) => formatMoney(amountCents, locale, currency),
    /** For balances: a negative one gets an explicit minus sign (spec §15.4). */
    signedMoney: (amountCents: number, currency?: string) =>
      `${amountCents < 0 ? "−" : ""}${formatMoney(Math.abs(amountCents), locale, currency)}`,
    date: (isoDate: string) => formatDate(isoDate, locale),
    month: (month: string) => formatMonth(month, locale),
    shortMonth: (month: string) => formatShortMonth(month, locale),
    compactNumber: (value: number) => formatCompactNumber(value, locale),
    monthName: (isoDate: string) => formatMonthName(isoDate, locale),
  };
}
