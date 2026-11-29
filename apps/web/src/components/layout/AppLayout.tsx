import { NavLink, Outlet } from "react-router";
import { ApiStatus } from "../ApiStatus";

const links = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/transactions", label: "Transactions" },
  { to: "/budgets", label: "Budgets" },
  { to: "/recurring", label: "Recurring" },
  { to: "/projection", label: "Projection" },
  { to: "/insights", label: "Insights" },
  { to: "/settings", label: "Settings" },
];

export function AppLayout() {
  return (
    <div className="app-shell">
      <nav aria-label="Main">
        <ul>
          {links.map(({ to, label, end }) => (
            <li key={to}>
              <NavLink to={to} end={end}>
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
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
