"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  changeCategoryStatus,
  createCategory,
  deleteCategory,
  reorderCategories,
  updateCategory,
  type Category,
  type CategoryStatusAction,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@/lib/api/categories";
import type { StaffSession } from "@/lib/api/staff-auth";
import { STAFF_SESSION_KEY } from "@/lib/auth/use-staff-session";
import { CATEGORIES_KEY } from "@/lib/catalog/use-categories";

export type SaveCategoryRequest =
  | { kind: "create"; input: CreateCategoryInput }
  | { kind: "update"; id: string; input: UpdateCategoryInput };

/**
 * Creates or updates a category. The CSRF token is read when the request is sent, so a session
 * rotated since the form opened still works. The lists refresh after every attempt, failed ones
 * too: a timed-out create may have been saved, and a conflict means the list is stale.
 */
export function useSaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: SaveCategoryRequest) => {
      const csrfToken = queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken;
      return request.kind === "create"
        ? createCategory(csrfToken, request.input)
        : updateCategory(csrfToken, request.id, request.input);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  });
}

export type CategoryAction = CategoryStatusAction | "delete";

/**
 * Archive, restore or delete, checked against the version shown in the list: if someone changed
 * the category since, the server refuses (VERSION_CONFLICT) instead of acting on a stale view.
 */
export function useCategoryAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, category }: { action: CategoryAction; category: Category }): Promise<unknown> => {
      const csrfToken = queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken;
      return action === "delete"
        ? deleteCategory(csrfToken, category.id, category.version)
        : changeCategoryStatus(csrfToken, action, category.id, category.version);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  });
}

/**
 * Saves the order of one sibling list. On success the cached active list takes the new order at
 * once (so the screen doesn't flash back to the old order while it refetches).
 */
export function useReorderCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ parentId, orderedIds }: { parentId: string | null; orderedIds: string[] }) =>
      reorderCategories(queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken, parentId, orderedIds),
    onSuccess: (_result, { orderedIds }) => {
      const position = new Map(orderedIds.map((id, index) => [id, index]));
      queryClient.setQueryData<Category[]>([...CATEGORIES_KEY, "active"], (items) =>
        items
          ?.map((item) => (position.has(item.id) ? { ...item, sortOrder: position.get(item.id) ?? item.sortOrder } : item))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
  });
}
