"use client";

import { useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ReorderList, type ReorderItem } from "@/components/admin/catalog/reorder-list";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { toDisplayError } from "@/lib/api/error-message";
import { toast } from "@/lib/toast";

/** The parts of a reorder mutation the panel uses; variables are the ids in their new order. */
export interface ReorderSave {
  mutate: (orderedIds: string[], options: { onSuccess: () => void }) => void;
  reset: () => void;
  isPending: boolean;
  error: Error | null;
}

interface ReorderPanelProps {
  /** Unique per page (drag-and-drop accessibility ids). */
  id: string;
  title: string;
  description: string;
  /** The list in its saved order. */
  items: readonly ReorderItem[];
  save: ReorderSave;
  onDone: () => void;
  /** Controls above the list (categories: the list picker); told whether there are unsaved moves. */
  header?: (state: { dirty: boolean; saving: boolean }) => ReactNode;
}

/**
 * Reorder mode for one list. Rows move by drag handle (mouse and touch) or by up/down buttons
 * (keyboard, screen readers, small screens); both edit the same draft, which is saved only on
 * "Save order". The server rejects an order that no longer matches the list, so a stale draft
 * never misplaces rows.
 */
export function ReorderPanel({ id, title, description, items, save, onDone, header }: ReorderPanelProps) {
  /** Null until staff move something: until then the list follows the saved order. */
  const [order, setOrder] = useState<string[] | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const savedIds = items.map((item) => item.id);
  const ids = order ?? savedIds;
  const byId = new Map(items.map((item) => [item.id, item]));
  const rows = ids.flatMap((itemId) => byId.get(itemId) ?? []);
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
    save.mutate(ids, {
      onSuccess: () => {
        backToSaved("");
        toast.success("Order saved.");
      },
    });

  const error = save.error ? toDisplayError(save.error) : null;

  return (
    <section aria-labelledby="reorder-title" className="rounded-xl border border-line bg-surface">
      <div className="space-y-4 border-b border-line p-5">
        <div>
          <h2 id="reorder-title" className="text-h3 text-ink">
            {title}
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">{description}</p>
        </div>
        {header?.({ dirty, saving: save.isPending })}
      </div>

      <ReorderList id={id} rows={rows} onMove={move} onPlace={place} disabled={save.isPending} />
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
