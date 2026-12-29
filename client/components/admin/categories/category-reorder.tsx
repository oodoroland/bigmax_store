"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { CategoryReorderList } from "@/components/admin/categories/category-reorder-list";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { SelectField } from "@/components/ui/select-field";
import type { Category } from "@/lib/api/categories";
import { toDisplayError } from "@/lib/api/error-message";
import { useReorderCategories } from "@/lib/catalog/category-mutations";
import { siblingLists } from "@/lib/catalog/category-tree";
import { toast } from "@/lib/toast";

/**
 * Reorder mode: one sibling list at a time (the server saves one list per request and rejects a
 * list that no longer matches, so a stale order never misplaces rows). Rows move by drag handle
 * (mouse and touch) or by up/down buttons (keyboard, screen readers, small screens); both edit the
 * same draft, which is saved only on "Save order".
 */
export function CategoryReorder({ categories, onDone }: { categories: readonly Category[]; onDone: () => void }) {
  const save = useReorderCategories();
  const [listKey, setListKey] = useState("top");
  /** Null until staff move something: until then the list follows the saved order. */
  const [order, setOrder] = useState<string[] | null>(null);
  const [announcement, setAnnouncement] = useState("");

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

  const savedIds = list.items.map((category) => category.id);
  const ids = order ?? savedIds;
  const byId = new Map(list.items.map((category) => [category.id, category]));
  const rows = ids.flatMap((id) => byId.get(id) ?? []);
  const dirty = order !== null && order.join() !== savedIds.join();

  /** Moves one row to a new position in the draft order; returns the moved row. */
  const place = (from: number, to: number) => {
    const moved = rows[from];
    if (!moved || from === to || to < 0 || to >= rows.length) return null;
    const next = rows.map((row) => row.id);
    next.splice(from, 1);
    next.splice(to, 0, moved.id);
    flushSync(() => {
      setOrder(next);
      setAnnouncement(`${moved.name} moved to position ${to + 1} of ${rows.length}.`);
      save.reset();
    });
    return moved;
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    const moved = place(index, target);
    if (!moved) return;
    // Keep focus on the moved row (React re-inserts moved nodes, which drops focus).
    const atEdge = delta < 0 ? target === 0 : target === rows.length - 1;
    const direction = delta < 0 ? (atEdge ? "down" : "up") : atEdge ? "up" : "down";
    document.getElementById(`reorder-${direction}-${moved.id}`)?.focus();
  };

  // Save and Reset are replaced by Done once the list is clean: move focus there instead of losing it.
  const backToSaved = (message: string) => {
    flushSync(() => {
      setOrder(null);
      setAnnouncement(message);
    });
    document.getElementById("reorder-done")?.focus();
  };

  const reset = () => {
    save.reset();
    backToSaved("Changes discarded.");
  };

  const submit = () =>
    save.mutate(
      { parentId: list.parentId, orderedIds: ids },
      {
        onSuccess: () => {
          backToSaved("");
          toast.success("Order saved.");
        },
      },
    );

  const error = save.isError ? toDisplayError(save.error) : null;

  return (
    <section aria-labelledby="reorder-title" className="rounded-xl border border-line bg-surface">
      <div className="space-y-4 border-b border-line p-5">
        <div>
          <h2 id="reorder-title" className="text-h3 text-ink">
            Reorder categories
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            Drag categories by the handle or use the arrows, then save. The store and this list use this order.
          </p>
        </div>
        <SelectField
          id="reorder-list"
          name="list"
          label="List"
          options={lists.map((candidate) => ({ value: candidate.key, label: candidate.label }))}
          value={list.key}
          onChange={(key) => {
            setListKey(key);
            setOrder(null);
            setAnnouncement("");
            save.reset();
          }}
          disabled={dirty || save.isPending}
          hint={dirty ? "Save or reset this list before choosing another." : undefined}
          className="md:max-w-sm"
        />
      </div>

      <CategoryReorderList rows={rows} onMove={move} onPlace={place} disabled={save.isPending} />
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      <div className="space-y-3 border-t border-line p-5">
        {error ? (
          <div className="space-y-2">
            <FormAlert message={error.message} requestId={error.requestId} />
            <Button variant="secondary" onClick={reset}>
              Start over with the latest order
            </Button>
          </div>
        ) : null}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {dirty ? (
            <>
              <Button variant="secondary" onClick={reset} disabled={save.isPending}>
                Reset
              </Button>
              <Button onClick={submit} pending={save.isPending} pendingLabel="Saving…">
                Save order
              </Button>
            </>
          ) : (
            <Button id="reorder-done" variant="secondary" onClick={onDone}>
              Done
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
