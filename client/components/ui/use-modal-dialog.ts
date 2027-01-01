"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * For a native <dialog> that is rendered only while open: shows it as a modal on mount, closes it
 * on unmount. The cleanup also runs when React Activity hides the page, so a hidden page never
 * keeps a modal open (which would leave the visible page inert).
 * On open, focus goes to the element marked `data-autofocus`: React's autoFocus runs before the
 * dialog is shown, so it would be lost.
 *
 * The browser can close the dialog by itself: after repeated Escape presses with no click or typing
 * in between, Chrome ignores the `cancel` event's preventDefault. When that happens, a dismissible
 * dialog is dismissed through `onDismiss` (so React unmounts it); otherwise it is reopened with
 * focus back where it was, so unsaved edits and errors stay visible.
 */
export function useModalDialog(dismissible: boolean, onDismiss: () => void) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const latest = useRef({ dismissible, onDismiss });
  useLayoutEffect(() => {
    latest.current = { dismissible, onDismiss };
  });

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let lastFocused: HTMLElement | null = null;
    const rememberFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) lastFocused = event.target;
    };
    const handleBrowserClose = () => {
      // The close event is queued, so it can arrive after the dialog is open again (an earlier
      // cleanup's close(), e.g. React's dev double-mount). Only a dialog still closed needs handling.
      if (dialog.open) return;
      if (latest.current.dismissible) return latest.current.onDismiss();
      dialog.showModal();
      const target = lastFocused?.isConnected && !lastFocused.matches(":disabled") ? lastFocused : null;
      (target ?? dialog.querySelector<HTMLElement>("[data-autofocus]"))?.focus();
    };

    dialog.addEventListener("focusin", rememberFocus);
    dialog.addEventListener("close", handleBrowserClose);
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      // Removed first: the close() below is ours (unmount or hidden page) and must not reopen it.
      dialog.removeEventListener("close", handleBrowserClose);
      dialog.removeEventListener("focusin", rememberFocus);
      dialog.close();
    };
  }, []);
  return dialogRef;
}
