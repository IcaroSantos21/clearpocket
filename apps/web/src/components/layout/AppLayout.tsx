import { useTranslation } from "react-i18next";
import { NavLink, Outlet } from "react-router";
import { LogoutButton } from "../auth/LogoutButton";
import { ApiStatus } from "../ApiStatus";
import { LanguageSwitcher } from "../LanguageSwitcher";

const links = [
  { to: "/", labelKey: "nav.dashboard", end: true },
  { to: "/transactions", labelKey: "nav.transactions" },
  { to: "/budgets", labelKey: "nav.budgets" },
  { to: "/recurring", labelKey: "nav.recurring" },
  { to: "/projection", labelKey: "nav.projection" },
  { to: "/insights", labelKey: "nav.insights" },
  { to: "/settings", labelKey: "nav.settings" },
] as const;

export function AppLayout() {
  const { t } = useTranslation();

  return (
    <div className="app-shell">
      <nav aria-label={t("nav.label")}>
        <ul>
          {links.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} end={"end" in link}>
                {t(link.labelKey)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <header>
        <LanguageSwitcher />
        <LogoutButton />
      </header>
      <main>
        <Outlet />
      </main>
      <footer>
        <ApiStatus />
      </footer>
    </div>
  );
}
