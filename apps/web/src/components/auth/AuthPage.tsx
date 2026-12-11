import type { ReactNode } from "react";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { Card } from "../ui/Card";
import styles from "./AuthPage.module.css";

/** Frame of the screens shown to someone who is not logged in. */
export function AuthPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.brand}>ClearPocket</p>
        <LanguageSwitcher />
      </header>
      <Card className="stack">
        <h1>{title}</h1>
        {children}
      </Card>
    </main>
  );
}
