"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Category } from "@/lib/api/categories";
import { toDisplayError } from "@/lib/api/error-message";
import { useCategoryAction, type CategoryAction } from "@/lib/catalog/category-mutations";

const STALE =
  "This category was changed by someone else since the list loaded. The list has been refreshed: close this and check it before trying again.";

const COPY: Record<CategoryAction, { title: (name: string) => string; confirm: string; pending: string }> = {
  archive: { title: (name) => `Archive “${name}”?`, confirm: "Archive", pending: "Archiving…" },
  restore: { title: (name) => `Restore “${name}”?`, confirm: "Restore", pending: "Restoring…" },
  delete: { title: (name) => `Delete “${name}” permanently?`, confirm: "Delete permanently", pending: "Deleting…" },
};

interface CategoryActionDialogProps {
  action: CategoryAction;
  category: Category;
  onClose: () => void;
  onDone: (action: CategoryAction, category: Category) => void;
}

/** Confirms archive, restore or delete. The server's rules decide; its reason shows here if it refuses. */
export function CategoryActionDialog({ action, category, onClose, onDone }: CategoryActionDialogProps) {
  const mutation = useCategoryAction();
  const copy = COPY[action];
  const busy = mutation.isPending || mutation.isSuccess;
  const error = mutation.isError ? toDisplayError(mutation.error, { VERSION_CONFLICT: STALE }) : null;

  return (
    <ConfirmDialog
      title={copy.title(category.name)}
      confirmLabel={copy.confirm}
      pendingLabel={copy.pending}
      tone={action === "delete" ? "danger" : "primary"}
      pending={busy}
      error={error}
      onClose={onClose}
      onConfirm={() => mutation.mutate({ action, category }, { onSuccess: () => onDone(action, category) })}
    >
      {action === "archive" ? (
        <p>It leaves the store and moves to Archived. Its name and slug stay reserved, and you can restore it at any time.</p>
      ) : null}
      {action === "restore" ? (
        <p>
          It moves back to Active, at the end of its list.{" "}
          {!category.isVisible
            ? "It stays hidden from the store until you show it."
            : category.parentId
              ? "It shows in the store again, unless its parent category is hidden."
              : "It shows in the store again."}
        </p>
      ) : null}
      {action === "delete" ? (
        <>
          <p>This can’t be undone. Use it only for a category created by mistake.</p>
          <p>To take a category off the store but keep it, archive it instead.</p>
        </>
      ) : null}
    </ConfirmDialog>
  );
}
