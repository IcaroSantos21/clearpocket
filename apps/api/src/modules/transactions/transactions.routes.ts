import { Router } from "express";
import { parseId } from "../../lib/id-param";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  listTransactions,
  updateTransaction,
} from "./transactions.service";

export const createTransactionsRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json(await listTransactions(db, res.locals.userId, req.query));
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await createTransaction(db, res.locals.userId, req.body));
  });

  router.get("/:id", async (req, res) => {
    res.json(await getTransaction(db, res.locals.userId, parseId(req.params)));
  });

  router.patch("/:id", async (req, res) => {
    res.json(await updateTransaction(db, res.locals.userId, parseId(req.params), req.body));
  });

  router.delete("/:id", async (req, res) => {
    await deleteTransaction(db, res.locals.userId, parseId(req.params));
    res.status(204).end();
  });

  return router;
};
