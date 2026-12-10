import { pino, type DestinationStream, type LoggerOptions } from "pino";
import { env } from "../config/env";

const options: LoggerOptions = {
  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    'req.headers["x-csrf-token"]',
    'res.headers["set-cookie"]',
    'res.headers["x-csrf-token"]',
  ],
};

export const createLogger = (destination?: DestinationStream, level = env.LOG_LEVEL) => {
  if (destination) return pino({ ...options, level }, destination);

  return pino({
    ...options,
    level,
    ...(env.NODE_ENV === "development" ? { transport: { target: "pino-pretty" } } : {}),
  });
};

export const logger = createLogger();
