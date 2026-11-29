import { useTranslation } from "react-i18next";

export function ProjectionPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("projection.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
