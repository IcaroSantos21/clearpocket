import { Router } from "express";
import { parseId } from "../../lib/id-param";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import {
  createRecurringRule,
  deleteRecurringRule,
  listRecurringRules,
  updateRecurringRule,
} from "./recurring.service";

export const createRecurringRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (_req, res) => {
    res.json(await listRecurringRules(db, res.locals.userId));
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await createRecurringRule(db, res.locals.userId, req.body));
  });

  router.patch("/:id", async (req, res) => {
    res.json(await updateRecurringRule(db, res.locals.userId, parseId(req.params), req.body));
  });

  router.delete("/:id", async (req, res) => {
    await deleteRecurringRule(db, res.locals.userId, parseId(req.params));
    res.status(204).end();
  });

  return router;
};
