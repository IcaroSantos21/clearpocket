import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { createUser } from "../users/users.service";
import { sendSession } from "./session.cookie";
import { createSession } from "./session.service";

export const createAuthRouter = (db: Database) => {
  const router = Router();

  router.post("/register", async (req, res) => {
    const user = await createUser(db, req.body);
    sendSession(res, await createSession(db, user.id));
    res.status(201).json(user);
  });

  return router;
};
