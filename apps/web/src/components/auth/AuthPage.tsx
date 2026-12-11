import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import logo from "../../assets/logo-dark.png";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { AuthArt } from "./AuthArt";
import styles from "./AuthPage.module.css";

/** Frame of the screens shown to someone who is not logged in. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <section className={styles.hero}>
          <p className={styles.headline}>{t("auth.hero")}</p>
          <AuthArt />
        </section>
        <div className={styles.column}>
          <header className={styles.language}>
            <LanguageSwitcher />
          </header>
          <div className={styles.content}>
            <img className={styles.logo} src={logo} alt="ClearPocket" width={651} height={403} />
            <h1 className={styles.title}>{title}</h1>
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
