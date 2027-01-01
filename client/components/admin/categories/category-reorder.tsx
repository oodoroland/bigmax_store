"use client";

import { useState } from "react";
import { ReorderPanel, type ReorderSave } from "@/components/admin/catalog/reorder-panel";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import type { Category } from "@/lib/api/categories";
import { useReorderCategories } from "@/lib/catalog/category-mutations";
import { siblingLists } from "@/lib/catalog/category-tree";

/**
 * Category reorder mode: one sibling list at a time (the server saves one list per request).
 * Choosing another list remounts the panel, which drops the previous list's draft.
 */
export function CategoryReorder({ categories, onDone }: { categories: readonly Category[]; onDone: () => void }) {
  const mutation = useReorderCategories();
  const [listKey, setListKey] = useState("top");

  const lists = siblingLists(categories);
  const list = lists.find((candidate) => candidate.key === listKey) ?? lists[0];
  if (!list) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5">
        <p className="text-body-sm text-ink-muted">There is no list with two or more categories to reorder.</p>
        <Button variant="secondary" onClick={onDone} className="mt-4">
          Done
        </Button>
      </div>
    );
  }

  const save: ReorderSave = {
    mutate: (orderedIds, options) => mutation.mutate({ parentId: list.parentId, orderedIds }, options),
    reset: mutation.reset,
    isPending: mutation.isPending,
    error: mutation.error,
  };

  return (
    <ReorderPanel
      key={list.key}
      id="category-reorder"
      title="Reorder categories"
      description="Drag categories by the handle or use the arrows, then save. The store and this list use this order."
      items={list.items}
      save={save}
      onDone={onDone}
      header={({ dirty, saving }) => (
        <SelectField
          id="reorder-list"
          name="list"
          label="List"
          options={lists.map((candidate) => ({ value: candidate.key, label: candidate.label }))}
          value={list.key}
          onChange={(key) => {
            setListKey(key);
            mutation.reset();
          }}
          disabled={dirty || saving}
          hint={dirty ? "Save or reset this list before choosing another." : undefined}
          className="md:max-w-sm"
        />
      )}
    />
  );
}
