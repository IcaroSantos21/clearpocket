import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { createUser, verifyCredentials } from "../users/users.service";
import { requireSession } from "./require-session";
import { clearSessionCookie, readSessionToken, sendSession } from "./session.cookie";
import { createSession, deleteExpiredSessions, deleteSession } from "./session.service";

export const createAuthRouter = (db: Database) => {
  const router = Router();

  router.post("/register", async (req, res) => {
    const user = await createUser(db, req.body);
    sendSession(res, await createSession(db, user.id));
    res.status(201).json(user);
  });

  router.post("/login", async (req, res) => {
    const user = await verifyCredentials(db, req.body);

    // The new session replaces the one this browser had, so ids are never reused across logins.
    const previous = readSessionToken(req);
    if (previous) await deleteSession(db, previous);
    await deleteExpiredSessions(db, user.id);

    sendSession(res, await createSession(db, user.id));
    res.json(user);
  });

  router.post("/logout", requireSession(db), async (req, res) => {
    await deleteSession(db, readSessionToken(req) ?? "");
    clearSessionCookie(res);
    res.status(204).end();
  });

  return router;
};
