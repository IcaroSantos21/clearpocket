import { Router, type Request } from "express";
import type { Database } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { createUser, findUserById, verifyCredentials } from "../users/users.service";
import { createLoginLimiter, createRegisterLimiter } from "./rate-limit";
import { requireSameOrigin } from "./require-same-origin";
import { requireSession } from "./require-session";
import { clearSessionCookie, CSRF_HEADER, readSessionToken, sendSession } from "./session.cookie";
import { createSession, deleteExpiredSessions, revokeSession } from "./session.service";

export const createAuthRouter = (db: Database) => {
  const router = Router();

  // A new session replaces the one this browser had, which would otherwise stay valid.
  const revokePreviousSession = async (req: Request) => {
    const previous = readSessionToken(req);
    if (previous) await revokeSession(db, previous);
  };

  router.post("/register", requireSameOrigin, createRegisterLimiter(), async (req, res) => {
    const user = await createUser(db, req.body);
    await revokePreviousSession(req);
    sendSession(res, await createSession(db, user.id));
    res.status(201).json(user);
  });

  router.post("/login", requireSameOrigin, createLoginLimiter(), async (req, res) => {
    const user = await verifyCredentials(db, req.body);

    await revokePreviousSession(req);
    await deleteExpiredSessions(db, user.id);

    sendSession(res, await createSession(db, user.id));
    res.json(user);
  });

  router.post("/logout", requireSession(db), async (req, res) => {
    await revokeSession(db, readSessionToken(req) ?? "");
    clearSessionCookie(res);
    res.status(204).end();
  });

  router.get("/me", requireSession(db), async (_req, res) => {
    const user = await findUserById(db, res.locals.userId);
    if (!user) throw new AppError(401, "UNAUTHORIZED", "Authentication required");

    // A reloaded page has the cookie but lost the token, so it gets it back here.
    res.set(CSRF_HEADER, res.locals.csrfToken);
    res.json(user);
  });

  return router;
};
