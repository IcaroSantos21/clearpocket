import { useTranslation } from "react-i18next";

export function InsightsPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("insights.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
