import { useTranslation } from "react-i18next";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "pt-BR", label: "Português" },
];

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();

  return (
    <label>
      {t("settings.language.label")}{" "}
      <select
        value={i18n.resolvedLanguage}
        onChange={(event) => i18n.changeLanguage(event.target.value)}
      >
        {LANGUAGES.map(({ code, label }) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
