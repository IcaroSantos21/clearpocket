import express from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { logger as defaultLogger } from "./lib/logger";
import type { Database } from "./lib/prisma";
import { errorHandler } from "./middleware/error-handler";
import { notFound } from "./middleware/not-found";
import { createAuthRouter } from "./modules/auth/auth.routes";
import { healthRouter } from "./modules/health/health.routes";

export interface AppDependencies {
  db: Database;
  logger?: Logger;
}

export const createApp = ({ db, logger = defaultLogger }: AppDependencies) => {
  const app = express();
  app.disable("x-powered-by");
  app.use(pinoHttp({ logger }));
  app.use(express.json());

  const api = express.Router();
  api.use("/health", healthRouter);
  api.use("/auth", createAuthRouter(db));
  app.use("/api/v1", api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
