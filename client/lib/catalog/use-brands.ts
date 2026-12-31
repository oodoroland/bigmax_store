"use client";

import { useQuery } from "@tanstack/react-query";
import { listBrands } from "@/lib/api/brands";

/** Brand mutations invalidate this prefix, which refreshes both lists. */
export const BRANDS_KEY = ["brands"] as const;

export function useBrands(archived: boolean, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: [...BRANDS_KEY, archived ? "archived" : "active"],
    queryFn: ({ signal }) => listBrands(archived, signal),
    enabled: options.enabled ?? true,
  });
}
