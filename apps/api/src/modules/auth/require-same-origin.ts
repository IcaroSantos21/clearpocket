import type { Request, RequestHandler } from "express";
import { AppError } from "../../lib/errors";

const originHost = (origin: string) => (URL.canParse(origin) ? new URL(origin).host : null);

const isSameOrigin = (req: Request) => {
  // Set by the browser and unaffected by a proxy that rewrites Host.
  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin" || fetchSite === "none";

  // Without either header the caller is not a browser, so there is no cookie to abuse.
  const origin = req.get("origin");
  return !origin || originHost(origin) === req.get("host");
};

/** CSRF protection for the routes that create a session, which have no token yet (ADR-003). */
export const requireSameOrigin: RequestHandler = (req, _res, next) => {
  if (!isSameOrigin(req)) throw new AppError(403, "FORBIDDEN", "Cross-origin request");
  next();
};
