import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { getInsights } from "./insights.service";

export const createInsightsRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json(await getInsights(db, res.locals.userId, req.query));
  });

  return router;
};
