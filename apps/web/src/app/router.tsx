import { createBrowserRouter, type RouteObject } from "react-router";
import { AppLayout } from "../components/layout/AppLayout";
import { BudgetsPage } from "../pages/BudgetsPage";
import { DashboardPage } from "../pages/DashboardPage";
import { InsightsPage } from "../pages/InsightsPage";
import { LoginPage } from "../pages/LoginPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { ProjectionPage } from "../pages/ProjectionPage";
import { RecurringPage } from "../pages/RecurringPage";
import { SettingsPage } from "../pages/SettingsPage";
import { SignUpPage } from "../pages/SignUpPage";
import { TransactionsPage } from "../pages/TransactionsPage";
import { DesignPage } from "../pages/DesignPage";

export const routes: RouteObject[] = [
  { path: "/login", Component: LoginPage },
  { path: "/signup", Component: SignUpPage },
  {
    path: "/",
    Component: AppLayout,
    children: [
      { index: true, Component: DashboardPage },
      ...(import.meta.env.DEV ? [{ path: "design", Component: DesignPage }] : []),
      { path: "transactions", Component: TransactionsPage },
      { path: "budgets", Component: BudgetsPage },
      { path: "recurring", Component: RecurringPage },
      { path: "projection", Component: ProjectionPage },
      { path: "insights", Component: InsightsPage },
      { path: "settings", Component: SettingsPage },
    ],
  },
  { path: "*", Component: NotFoundPage },
];

export const router = createBrowserRouter(routes);
