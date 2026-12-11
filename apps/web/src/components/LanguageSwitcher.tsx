import { localeSchema, type Locale } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { updateProfile } from "../lib/auth-api";
import { errorKey } from "../lib/error-key";
import { isLoggedIn, setSessionLocale } from "../lib/session";
import styles from "./LanguageSwitcher.module.css";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "pt-BR", label: "Português" },
];

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    // One save at a time, so the profile ends with the last choice.
    scope: { id: "profile-locale" },
    mutationFn: (locale: Locale) => updateProfile({ locale }),
  });

  const change = (locale: Locale) => {
    void i18n.changeLanguage(locale);
    if (!isLoggedIn(queryClient)) return;
    setSessionLocale(queryClient, locale);
    mutation.mutate(locale);
  };

  return (
    <div className={styles.switcher}>
      {mutation.error ? <span role="alert">{t(errorKey(mutation.error))}</span> : null}
      <label>
        {t("settings.language.label")}{" "}
        <select
          className={styles.select}
          value={i18n.resolvedLanguage}
          onChange={(event) => change(localeSchema.parse(event.target.value))}
        >
          {LANGUAGES.map(({ code, label }) => (
            <option key={code} value={code} lang={code}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
