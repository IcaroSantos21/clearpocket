import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { createPrismaClient } from "./lib/prisma";

const app = createApp({ db: createPrismaClient(env.DATABASE_URL) });

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "API listening");
});

const shutdown = (signal: string) => {
  logger.info({ signal }, "shutting down");
  server.close(() => process.exit(0));
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
