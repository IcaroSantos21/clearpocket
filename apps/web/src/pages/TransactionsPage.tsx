import { useTranslation } from "react-i18next";

export function TransactionsPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("transactions.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
