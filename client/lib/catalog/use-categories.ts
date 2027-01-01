"use client";

import { useQuery } from "@tanstack/react-query";
import { listCategories } from "@/lib/api/categories";

/** Category mutations invalidate this prefix, which refreshes both lists. */
export const CATEGORIES_KEY = ["categories"] as const;

export function useCategories(archived: boolean, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...CATEGORIES_KEY, archived ? "archived" : "active"],
    queryFn: ({ signal }) => listCategories(archived, signal),
    enabled: options.enabled ?? true,
  });
}
