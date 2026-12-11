import { z } from "zod";
import { requireChanges, singleLineSchema } from "./common";

/** Keys of the categories every user has. The frontend translates them. */
export const SYSTEM_CATEGORY_KEYS = [
  "FOOD",
  "TRANSPORT",
  "HOUSING",
  "HEALTH",
  "LEISURE",
  "EDUCATION",
  "INCOME",
  "OTHER",
] as const;

export type SystemCategoryKey = (typeof SYSTEM_CATEGORY_KEYS)[number];

export const CATEGORY_NAME_MAX_LENGTH = 50;

export const categoryNameSchema = singleLineSchema.trim().min(1).max(CATEGORY_NAME_MAX_LENGTH);

export const createCategoryRequestSchema = z.strictObject({ name: categoryNameSchema });

export type CreateCategoryRequest = z.infer<typeof createCategoryRequestSchema>;

export const updateCategoryRequestSchema = z
  .strictObject({ name: categoryNameSchema, archived: z.boolean() })
  .partial()
  .superRefine(requireChanges);

export type UpdateCategoryRequest = z.infer<typeof updateCategoryRequestSchema>;

export const listCategoriesQuerySchema = z.strictObject({
  includeArchived: z.enum(["true", "false"]).default("false"),
});
