import { Router } from "express";
import { parseId } from "../../lib/id-param";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import {
  createRecurringRule,
  deleteRecurringRule,
  listOccurrences,
  listRecurringRules,
  postOccurrence,
  resetOccurrence,
  updateOccurrence,
  updateRecurringRule,
} from "./recurring.service";

export const createRecurringRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (_req, res) => {
    res.json(await listRecurringRules(db, res.locals.userId));
  });

  // Before `/:id`, which would take "occurrences" for an id.
  router.get("/occurrences", async (req, res) => {
    res.json(await listOccurrences(db, res.locals.userId, req.query));
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await createRecurringRule(db, res.locals.userId, req.body));
  });

  router.patch("/:id", async (req, res) => {
    res.json(await updateRecurringRule(db, res.locals.userId, parseId(req.params), req.body));
  });

  router.patch("/:id/occurrences/:originalDate", async (req, res) => {
    res.json(await updateOccurrence(db, res.locals.userId, req.params, req.body));
  });

  router.post("/:id/occurrences/:originalDate/post", async (req, res) => {
    res.status(201).json(await postOccurrence(db, res.locals.userId, req.params, req.body));
  });

  router.delete("/:id/occurrences/:originalDate", async (req, res) => {
    await resetOccurrence(db, res.locals.userId, req.params);
    res.status(204).end();
  });

  router.delete("/:id", async (req, res) => {
    await deleteRecurringRule(db, res.locals.userId, parseId(req.params));
    res.status(204).end();
  });

  return router;
};
