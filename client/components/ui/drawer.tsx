"use client";

import { useId, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { useModalDialog } from "@/components/ui/use-modal-dialog";

/** Layout for a form inside the drawer: a scrolling body above a fixed footer. */
export const drawerFormClassName = "flex min-h-0 flex-1 flex-col";
/** Use on a `<fieldset disabled={busy}>` so edits can't be made while a save is in flight (min-w-0: fieldsets default to min-content width). */
export const drawerBodyClassName = "min-w-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 md:px-6";
export const drawerFooterClassName = "flex gap-3 border-t border-line bg-surface px-5 py-4 md:px-6 [&>*]:flex-1";

interface DrawerProps {
  title: string;
  /** Called by the close button, and by Escape or a backdrop click when `dismissible`. */
  onClose: () => void;
  /** False while there are unsaved changes or a save is running: only an explicit close works. */
  dismissible: boolean;
  /** Close button inert (a save is running). */
  closeDisabled?: boolean;
  children: ReactNode;
}

/**
 * Side panel for create/edit forms: full screen on phones, a right-hand panel from `md`.
 * Rendered only while open. A native modal <dialog> gives the focus trap, the inert page behind
 * it and focus return to the button that opened it (see useModalDialog for initial focus).
 */
export function Drawer({ title, onClose, dismissible, closeDisabled = false, children }: DrawerProps) {
  const dialogRef = useModalDialog(dismissible, onClose);
  const titleId = useId();

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape: React decides whether the drawer closes (it unmounts it).
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-none animate-drawer-in bg-surface p-0 text-ink backdrop:bg-navy/60 md:w-md md:max-w-[90vw]"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line py-3 pr-2 pl-5 md:pl-6">
          <h2 id={titleId} className="text-h3 text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="Close"
            className="flex size-11 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink disabled:cursor-wait disabled:opacity-50"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
