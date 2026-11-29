import { useTranslation } from "react-i18next";

export function RecurringPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("recurring.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
