import { rateLimit, type Options } from "express-rate-limit";
import { AppError } from "../../lib/errors";

const MINUTE_MS = 60 * 1000;

// Counted per client IP and kept in memory: one API process, reset on restart.
const createLimiter = (options: Partial<Options>) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, "RATE_LIMITED", "Too many attempts")),
    ...options,
  });

export const createLoginLimiter = () =>
  createLimiter({ windowMs: 15 * MINUTE_MS, limit: 10, skipSuccessfulRequests: true });

export const createRegisterLimiter = () => createLimiter({ windowMs: 60 * MINUTE_MS, limit: 5 });
