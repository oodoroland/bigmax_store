"use client";

import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Brand } from "@/lib/api/brands";
import { toDisplayError } from "@/lib/api/error-message";
import { useBrandAction, type BrandAction } from "@/lib/catalog/brand-mutations";

const STALE =
  "This brand was changed by someone else since the list loaded. The list has been refreshed: close this and check it before trying again.";

const COPY: Record<BrandAction, { title: (name: string) => string; confirm: string; pending: string }> = {
  archive: { title: (name) => `Archive “${name}”?`, confirm: "Archive", pending: "Archiving…" },
  restore: { title: (name) => `Restore “${name}”?`, confirm: "Restore", pending: "Restoring…" },
  delete: { title: (name) => `Delete “${name}” permanently?`, confirm: "Delete permanently", pending: "Deleting…" },
};

interface BrandActionDialogProps {
  action: BrandAction;
  brand: Brand;
  onClose: () => void;
  onDone: (action: BrandAction, brand: Brand) => void;
}

/** Confirms archive, restore or delete. The server's rules decide; its reason shows here if it refuses. */
export function BrandActionDialog({ action, brand, onClose, onDone }: BrandActionDialogProps) {
  const mutation = useBrandAction();
  const copy = COPY[action];
  const busy = mutation.isPending || mutation.isSuccess;
  const error = mutation.isError ? toDisplayError(mutation.error, { VERSION_CONFLICT: STALE }) : null;

  return (
    <ConfirmDialog
      title={copy.title(brand.name)}
      confirmLabel={copy.confirm}
      pendingLabel={copy.pending}
      tone={action === "delete" ? "danger" : "primary"}
      pending={busy}
      error={error}
      onClose={onClose}
      onConfirm={() => mutation.mutate({ action, brand }, { onSuccess: () => onDone(action, brand) })}
    >
      {action === "archive" ? (
        <p>It leaves the store and moves to Archived. Its name and slug stay reserved, and you can restore it at any time.</p>
      ) : null}
      {action === "restore" ? (
        <p>
          It moves back to Active, at the end of the list.{" "}
          {brand.isVisible ? "It shows in the store again." : "It stays hidden from the store until you show it."}
        </p>
      ) : null}
      {action === "delete" ? (
        <>
          <p>This can’t be undone. Use it only for a brand created by mistake.</p>
          <p>To take a brand off the store but keep it, archive it instead.</p>
        </>
      ) : null}
    </ConfirmDialog>
  );
}
