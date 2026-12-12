import {
  createCategoryRequestSchema,
  listCategoriesQuerySchema,
  updateCategoryRequestSchema,
} from "@clearpocket/shared";
import { Prisma } from "../../generated/prisma/client";
import { AppError } from "../../lib/errors";
import type { Database } from "../../lib/prisma";

const publicCategory = {
  id: true,
  key: true,
  name: true,
  archivedAt: true,
} satisfies Prisma.CategorySelect;

/** What a user can see and use: the system categories and their own. */
export const visibleTo = (userId: string): Prisma.CategoryWhereInput => ({
  OR: [{ userId: null }, { userId }],
});

/** For a new use of a category: it must be visible to the user and not archived. */
export const assertCategoryUsable = async (db: Database, userId: string, categoryId: string) => {
  const category = await db.category.findFirst({
    where: { id: categoryId, ...visibleTo(userId) },
    select: { archivedAt: true },
  });

  if (!category) throw new AppError(404, "NOT_FOUND", "Resource not found");
  if (category.archivedAt) throw new AppError(409, "CONFLICT", "Category is archived");
};

const duplicateNameAsConflict = (error: unknown): never => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new AppError(409, "CONFLICT", "Category name already used");
  }
  throw error;
};

export const listCategories = async (db: Database, userId: string, query: unknown) => {
  const { includeArchived } = listCategoriesQuerySchema.parse(query);

  return db.category.findMany({
    where: { ...visibleTo(userId), ...(includeArchived === "true" ? {} : { archivedAt: null }) },
    // System categories have no name and fixed ids, so they come first, in their own order.
    orderBy: [{ name: { sort: "asc", nulls: "first" } }, { id: "asc" }],
    select: publicCategory,
  });
};

export const createCategory = async (db: Database, userId: string, input: unknown) => {
  const { name } = createCategoryRequestSchema.parse(input);

  return db.category
    .create({ data: { userId, name }, select: publicCategory })
    .catch(duplicateNameAsConflict);
};

export const updateCategory = async (db: Database, userId: string, id: string, input: unknown) => {
  const { name, archived } = updateCategoryRequestSchema.parse(input);
  const category = await db.category.findFirst({
    where: { id, ...visibleTo(userId) },
    select: { userId: true, archivedAt: true },
  });

  if (!category) throw new AppError(404, "NOT_FOUND", "Resource not found");
  if (category.userId === null) {
    throw new AppError(403, "FORBIDDEN", "System categories cannot be changed");
  }

  const archivedAt =
    archived === undefined ? undefined : archived ? (category.archivedAt ?? new Date()) : null;

  return db.category
    .update({ where: { id, userId }, data: { name, archivedAt }, select: publicCategory })
    .catch(duplicateNameAsConflict);
};
