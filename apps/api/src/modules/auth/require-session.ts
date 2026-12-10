import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";
import { CSRF_HEADER, readSessionToken } from "./session.cookie";
import { findSession } from "./session.service";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const sameToken = (received: string, expected: string) => {
  const [a, b] = [Buffer.from(received), Buffer.from(expected)];
  // timingSafeEqual throws on different byte lengths.
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * Guards a protected route: 401 without a live session, 403 for a write without its CSRF token.
 * Handlers take the owner of the data from `res.locals.userId`, never from the request.
 */
export const requireSession =
  (db: Database): RequestHandler =>
  async (req, res, next) => {
    const token = readSessionToken(req);
    const session = token ? await findSession(db, token) : null;
    if (!session) throw new AppError(401, "UNAUTHORIZED", "Authentication required");

    if (
      !SAFE_METHODS.has(req.method) &&
      !sameToken(req.get(CSRF_HEADER) ?? "", session.csrfToken)
    ) {
      throw new AppError(403, "FORBIDDEN", "Invalid CSRF token");
    }

    res.locals.userId = session.userId;
    res.locals.csrfToken = session.csrfToken;
    next();
  };
