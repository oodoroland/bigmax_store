"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * For a native <dialog> that is rendered only while open: shows it as a modal on mount, closes it
 * on unmount. The cleanup also runs when React Activity hides the page, so a hidden page never
 * keeps a modal open (which would leave the visible page inert).
 * On open, focus goes to the element marked `data-autofocus`: React's autoFocus runs before the
 * dialog is shown, so it would be lost.
 */
export function useModalDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog.close();
  }, []);
  return dialogRef;
}
