import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { listAlerts } from "./alerts.service";

export const createAlertsRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json(await listAlerts(db, res.locals.userId, req.query));
  });

  return router;
};
