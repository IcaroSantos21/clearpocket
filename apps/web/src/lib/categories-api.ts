import type {
  CreateCategoryRequest,
  SystemCategoryKey,
  UpdateCategoryRequest,
} from "@clearpocket/shared";
import { apiFetch } from "./api-client";

export interface Category {
  id: string;
  key: SystemCategoryKey | null;
  name: string | null;
  archivedAt: string | null;
}

/** Archived ones too: the history still needs their names. */
export const listCategories = async () =>
  (await apiFetch<{ items: Category[] }>("/categories?includeArchived=true")).items;

export const createCategory = (category: CreateCategoryRequest) =>
  apiFetch<Category>("/categories", { method: "POST", body: JSON.stringify(category) });

export const updateCategory = (id: string, changes: UpdateCategoryRequest) =>
  apiFetch<Category>(`/categories/${id}`, { method: "PATCH", body: JSON.stringify(changes) });
