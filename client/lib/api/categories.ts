import { apiRequest } from "@/lib/api/client";

/** Mirrors the server's CategoryView (server/src/modules/catalog/category-queries.ts). */
export interface Category {
  id: string;
  /** Null for a top-level category. Categories are at most two levels deep. */
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  sortOrder: number;
  /** Active (not archived) subcategories. */
  childCount: number;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * The whole active or archived list in one response, ordered by sort order then name. The server
 * caps the table (500), so there is no pagination: screens build the tree in memory.
 */
export async function listCategories(archived: boolean, signal?: AbortSignal): Promise<Category[]> {
  const query = archived ? "?archived=true" : "";
  const page = await apiRequest<{ items: Category[] }>(`/admin/catalog/categories${query}`, { signal });
  return page.items;
}

export interface CreateCategoryInput {
  name: string;
  /** Omitted: the server generates one from the name. */
  slug?: string;
  parentId: string | null;
  description: string | null;
  isVisible: boolean;
}

/** Only the fields being changed, plus the version the form was opened at (optimistic locking). */
export type UpdateCategoryInput = Partial<CreateCategoryInput> & { expectedVersion: number };

export function createCategory(csrfToken: string | undefined, input: CreateCategoryInput): Promise<Category> {
  return apiRequest<Category>("/admin/catalog/categories", { method: "POST", body: input, csrfToken });
}

export function updateCategory(csrfToken: string | undefined, id: string, input: UpdateCategoryInput): Promise<Category> {
  return apiRequest<Category>(`/admin/catalog/categories/${id}`, { method: "PATCH", body: input, csrfToken });
}

export type CategoryStatusAction = "archive" | "restore";

/** Archive hides a category from the store and the active list; restore brings it back. */
export function changeCategoryStatus(
  csrfToken: string | undefined,
  action: CategoryStatusAction,
  id: string,
  expectedVersion: number,
): Promise<Category> {
  return apiRequest<Category>(`/admin/catalog/categories/${id}/${action}`, {
    method: "POST",
    body: { expectedVersion },
    csrfToken,
  });
}

/** Permanent; the server allows it only for categories nothing depends on. */
export function deleteCategory(csrfToken: string | undefined, id: string, expectedVersion: number): Promise<void> {
  return apiRequest<void>(`/admin/catalog/categories/${id}?expectedVersion=${expectedVersion}`, {
    method: "DELETE",
    csrfToken,
  });
}

/** Sets the display order of one sibling list. `orderedIds` must be exactly its active categories. */
export function reorderCategories(csrfToken: string | undefined, parentId: string | null, orderedIds: string[]): Promise<void> {
  return apiRequest<void>("/admin/catalog/categories/reorder", { method: "POST", body: { parentId, orderedIds }, csrfToken });
}
