"use client";

import { ReorderPanel, type ReorderSave } from "@/components/admin/catalog/reorder-panel";
import type { Brand } from "@/lib/api/brands";
import { useReorderBrands } from "@/lib/catalog/brand-mutations";

/** Brand reorder mode: the whole active list (the server saves it in one request). */
export function BrandReorder({ brands, onDone }: { brands: readonly Brand[]; onDone: () => void }) {
  const mutation = useReorderBrands();
  const save: ReorderSave = {
    mutate: (orderedIds, options) => mutation.mutate(orderedIds, options),
    reset: mutation.reset,
    isPending: mutation.isPending,
    error: mutation.error,
  };

  return (
    <ReorderPanel
      id="brand-reorder"
      title="Reorder brands"
      description="Drag brands by the handle or use the arrows, then save. The store and this list use this order."
      items={brands}
      save={save}
      onDone={onDone}
    />
  );
}
