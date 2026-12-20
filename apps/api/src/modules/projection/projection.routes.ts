import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { getProjection } from "./projection.service";

export const createProjectionRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json(await getProjection(db, res.locals.userId, req.query));
  });

  return router;
};
