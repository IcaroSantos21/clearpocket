import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { updateProfile } from "./users.service";

/** Routes of the logged-in user's own account, mounted on `/me`. */
export const createProfileRouter = (db: Database) => {
  const router = Router();

  router.patch("/", requireSession(db), async (req, res) => {
    res.json(await updateProfile(db, res.locals.userId, req.body));
  });

  return router;
};
