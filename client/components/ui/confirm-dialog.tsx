"use client";

import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { useModalDialog } from "@/components/ui/use-modal-dialog";
import type { DisplayError } from "@/lib/api/error-message";

interface ConfirmDialogProps {
  title: string;
  /** What will happen, in plain words. */
  children: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  /** "danger" for permanent actions. */
  tone?: "primary" | "danger";
  pending: boolean;
  error: DisplayError | null;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * Asks before an action takes effect. Rendered only while open. Focus starts on Cancel, so a
 * stray Enter never confirms. The request's error stays in the dialog, next to the action.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, children, confirmLabel, pendingLabel, tone = "primary", pending, error, onConfirm, onClose } = props;
  const dialogRef = useModalDialog(!pending, onClose);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl bg-surface p-0 text-ink shadow-lg backdrop:bg-navy/60"
    >
      <div className="p-5 md:p-6">
        <h2 id={titleId} className="text-h3 break-words text-ink">
          {title}
        </h2>
        <div id={descriptionId} className="mt-2 space-y-2 text-body-sm text-ink-muted">
          {children}
        </div>
        {error ? (
          <div className="mt-4">
            <FormAlert message={error.message} requestId={error.requestId} />
          </div>
        ) : null}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={pending} data-autofocus>
            {error ? "Close" : "Cancel"}
          </Button>
          <Button variant={tone} onClick={onConfirm} pending={pending} pendingLabel={pendingLabel}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
