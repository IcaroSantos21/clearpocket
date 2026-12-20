import express from "express";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { logger as defaultLogger } from "./lib/logger";
import type { Database } from "./lib/prisma";
import { errorHandler } from "./middleware/error-handler";
import { notFound } from "./middleware/not-found";
import { createAlertsRouter } from "./modules/alerts/alerts.routes";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { createBudgetsRouter } from "./modules/budgets/budgets.routes";
import { createCategoriesRouter } from "./modules/categories/categories.routes";
import { createDashboardRouter } from "./modules/dashboard/dashboard.routes";
import { healthRouter } from "./modules/health/health.routes";
import { createInsightsRouter } from "./modules/insights/insights.routes";
import { createProjectionRouter } from "./modules/projection/projection.routes";
import { createRecurringRouter } from "./modules/recurring/recurring.routes";
import { createTransactionsRouter } from "./modules/transactions/transactions.routes";
import { createProfileRouter } from "./modules/users/users.routes";

export interface AppDependencies {
  db: Database;
  logger?: Logger;
}

export const createApp = ({ db, logger = defaultLogger }: AppDependencies) => {
  const app = express();
  app.disable("x-powered-by");
  app.use(pinoHttp({ logger }));
  // No CORS headers on purpose: the web app calls the API from its own origin.
  app.use(helmet());
  app.use(express.json());

  const api = express.Router();
  // Responses hold personal data and CSRF tokens.
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.use("/health", healthRouter);
  api.use("/auth", createAuthRouter(db));
  api.use("/me", createProfileRouter(db));
  api.use("/categories", createCategoriesRouter(db));
  api.use("/budgets", createBudgetsRouter(db));
  api.use("/recurring-rules", createRecurringRouter(db));
  api.use("/transactions", createTransactionsRouter(db));
  api.use("/dashboard", createDashboardRouter(db));
  api.use("/alerts", createAlertsRouter(db));
  api.use("/projection", createProjectionRouter(db));
  api.use("/insights", createInsightsRouter(db));
  app.use("/api/v1", api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
