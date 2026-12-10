import type { CookieOptions, Request, Response } from "express";
import type { createSession } from "./session.service";

export const SESSION_COOKIE = "__Host-session";
export const CSRF_HEADER = "X-CSRF-Token";

// The __Host- prefix requires Secure, Path=/ and no Domain.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
};

export const sendSession = (res: Response, session: Awaited<ReturnType<typeof createSession>>) => {
  res.cookie(SESSION_COOKIE, session.token, { ...cookieOptions, expires: session.expiresAt });
  res.set(CSRF_HEADER, session.csrfToken);
};

export const readSessionToken = (req: Request) =>
  req.headers.cookie
    ?.split(";")
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);

export const clearSessionCookie = (res: Response) => {
  res.clearCookie(SESSION_COOKIE, cookieOptions);
};
