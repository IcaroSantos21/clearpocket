import { Router } from "express";
import { parseId } from "../../lib/id-param";
import type { Database } from "../../lib/prisma";
import { requireSession } from "../auth/require-session";
import { createCategory, listCategories, updateCategory } from "./categories.service";

export const createCategoriesRouter = (db: Database) => {
  const router = Router();
  router.use(requireSession(db));

  router.get("/", async (req, res) => {
    res.json({ items: await listCategories(db, res.locals.userId, req.query) });
  });

  router.post("/", async (req, res) => {
    res.status(201).json(await createCategory(db, res.locals.userId, req.body));
  });

  router.patch("/:id", async (req, res) => {
    res.json(await updateCategory(db, res.locals.userId, parseId(req.params), req.body));
  });

  return router;
};
