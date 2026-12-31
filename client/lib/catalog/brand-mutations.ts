"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  changeBrandStatus,
  createBrand,
  deleteBrand,
  reorderBrands,
  updateBrand,
  type Brand,
  type BrandStatusAction,
  type CreateBrandInput,
  type UpdateBrandInput,
} from "@/lib/api/brands";
import type { StaffSession } from "@/lib/api/staff-auth";
import { STAFF_SESSION_KEY } from "@/lib/auth/use-staff-session";
import { BRANDS_KEY } from "@/lib/catalog/use-brands";

export type SaveBrandRequest =
  | { kind: "create"; input: CreateBrandInput }
  | { kind: "update"; id: string; input: UpdateBrandInput };

/**
 * Creates or updates a brand. The CSRF token is read when the request is sent, so a session
 * rotated since the form opened still works. The lists refresh after every attempt, failed ones
 * too: a timed-out create may have been saved, and a conflict means the list is stale.
 */
export function useSaveBrand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: SaveBrandRequest) => {
      const csrfToken = queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken;
      return request.kind === "create"
        ? createBrand(csrfToken, request.input)
        : updateBrand(csrfToken, request.id, request.input);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: BRANDS_KEY }),
  });
}

export type BrandAction = BrandStatusAction | "delete";

/**
 * Archive, restore or delete, checked against the version shown in the list: if someone changed
 * the brand since, the server refuses (VERSION_CONFLICT) instead of acting on a stale view.
 */
export function useBrandAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, brand }: { action: BrandAction; brand: Brand }): Promise<unknown> => {
      const csrfToken = queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken;
      return action === "delete"
        ? deleteBrand(csrfToken, brand.id, brand.version)
        : changeBrandStatus(csrfToken, action, brand.id, brand.version);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: BRANDS_KEY }),
  });
}

/**
 * Saves the display order of all active brands. On success the cached active list takes the new
 * order at once (so the screen doesn't flash back to the old order while it refetches).
 */
export function useReorderBrands() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      reorderBrands(queryClient.getQueryData<StaffSession>(STAFF_SESSION_KEY)?.csrfToken, orderedIds),
    onSuccess: (_result, orderedIds) => {
      const position = new Map(orderedIds.map((id, index) => [id, index]));
      queryClient.setQueryData<Brand[]>([...BRANDS_KEY, "active"], (items) =>
        items
          ?.map((item) => ({ ...item, sortOrder: position.get(item.id) ?? item.sortOrder }))
          .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: BRANDS_KEY }),
  });
}
