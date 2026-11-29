import express from "express";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger";
import { errorHandler } from "./middleware/error-handler";
import { notFound } from "./middleware/not-found";
import { healthRouter } from "./modules/health/health.routes";

export const createApp = () => {
  const app = express();
  app.disable("x-powered-by");
  app.use(pinoHttp({ logger }));
  app.use(express.json());

  const api = express.Router();
  api.use("/health", healthRouter);
  app.use("/api/v1", api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};
