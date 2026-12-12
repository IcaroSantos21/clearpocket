import { Router } from "express";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { listBudgets, setBudget } from "./budgets.service";

export const createBudgetsRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json(await listBudgets(db, res.locals.userId, req.query));
  });

  router.put("/:categoryId/:month", async (req, res) => {
    res.json(await setBudget(db, res.locals.userId, req.params, req.body));
  });

  return router;
};
