import { useTranslation } from "react-i18next";
import { NavLink, Outlet } from "react-router";
import logo from "../../assets/logo-dark.png";
import { useSession } from "../../lib/session";
import { ApiStatus } from "../ApiStatus";
import { LogoutButton } from "../auth/LogoutButton";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { NavIcon } from "./NavIcon";

const links = [
  { to: "/", icon: "dashboard", end: true },
  { to: "/transactions", icon: "transactions" },
  { to: "/categories", icon: "categories" },
  { to: "/budgets", icon: "budgets" },
  { to: "/recurring", icon: "recurring" },
  { to: "/projection", icon: "projection" },
  { to: "/insights", icon: "insights" },
  { to: "/settings", icon: "settings" },
] as const;

export function AppLayout() {
  const { t } = useTranslation();
  const email = useSession().data?.email ?? "";

  return (
    <div className="app-shell">
      <header>
        <img className="brand-mobile" src={logo} alt="ClearPocket" />
        <LanguageSwitcher />
      </header>
      <nav aria-label={t("nav.label")}>
        <img className="brand" src={logo} alt="ClearPocket" />
        <p className="account">
          <span className="avatar" aria-hidden="true">
            {email.charAt(0).toUpperCase()}
          </span>
          {email}
        </p>
        <ul>
          {links.map((link) => (
            <li key={link.to}>
              <NavLink to={link.to} end={"end" in link}>
                <NavIcon name={link.icon} />
                {t(`nav.${link.icon}`)}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="nav-end">
          <LogoutButton />
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
      <footer>
        <ApiStatus />
      </footer>
    </div>
  );
}
