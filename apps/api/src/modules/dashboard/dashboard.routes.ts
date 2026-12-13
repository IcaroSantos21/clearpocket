import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { getSafeToSpend, getSummary } from "./dashboard.service";

export const createDashboardRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/summary", async (req, res) => {
    res.json(await getSummary(db, res.locals.userId, req.query));
  });

  router.get("/safe-to-spend", async (req, res) => {
    res.json(await getSafeToSpend(db, res.locals.userId, req.query));
  });

  return router;
};
