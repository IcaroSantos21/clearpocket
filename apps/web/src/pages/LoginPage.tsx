import { useTranslation } from "react-i18next";

export function LoginPage() {
  const { t } = useTranslation();

  return (
    <section>
      <h1>{t("auth.login.title")}</h1>
      <p>{t("common.comingSoon")}</p>
    </section>
  );
}
