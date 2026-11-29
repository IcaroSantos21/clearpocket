import { useTranslation } from "react-i18next";

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("settings.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
