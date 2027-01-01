import { apiRequest } from "@/lib/api/client";

/** Mirrors the server's BrandView (server/src/modules/catalog/brand-queries.ts). */
export interface Brand {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  sortOrder: number;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

/** The whole active or archived list, in display order. The server caps brands (500): no pagination. */
export async function listBrands(archived: boolean, signal?: AbortSignal): Promise<Brand[]> {
  const query = archived ? "?archived=true" : "";
  const page = await apiRequest<{ items: Brand[] }>(`/admin/catalog/brands${query}`, { signal });
  return page.items;
}

export interface CreateBrandInput {
  name: string;
  /** Omitted: the server generates one from the name. */
  slug?: string;
  description: string | null;
  isVisible: boolean;
}

/** Only the fields being changed, plus the version the form was opened at (optimistic locking). */
export type UpdateBrandInput = Partial<CreateBrandInput> & { expectedVersion: number };

export function createBrand(csrfToken: string | undefined, input: CreateBrandInput): Promise<Brand> {
  return apiRequest<Brand>("/admin/catalog/brands", { method: "POST", body: input, csrfToken });
}

export function updateBrand(csrfToken: string | undefined, id: string, input: UpdateBrandInput): Promise<Brand> {
  return apiRequest<Brand>(`/admin/catalog/brands/${id}`, { method: "PATCH", body: input, csrfToken });
}

export type BrandStatusAction = "archive" | "restore";

export function changeBrandStatus(
  csrfToken: string | undefined,
  action: BrandStatusAction,
  id: string,
  expectedVersion: number,
): Promise<Brand> {
  return apiRequest<Brand>(`/admin/catalog/brands/${id}/${action}`, { method: "POST", body: { expectedVersion }, csrfToken });
}

/** Permanent; meant for brands created by mistake. */
export function deleteBrand(csrfToken: string | undefined, id: string, expectedVersion: number): Promise<void> {
  return apiRequest<void>(`/admin/catalog/brands/${id}?expectedVersion=${expectedVersion}`, { method: "DELETE", csrfToken });
}

/** Sets the display order. `orderedIds` must be exactly the active brands. */
export function reorderBrands(csrfToken: string | undefined, orderedIds: string[]): Promise<void> {
  return apiRequest<void>("/admin/catalog/brands/reorder", { method: "POST", body: { orderedIds }, csrfToken });
}
