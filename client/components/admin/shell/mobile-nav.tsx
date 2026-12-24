"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { CloseIcon, MenuIcon } from "@/components/icons";
import { Sidebar } from "@/components/admin/shell/sidebar";

const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * Menu button + slide-in navigation for phones and tablets. A native modal <dialog> provides
 * the focus trap, Escape to close, an inert page behind it and focus return to the button.
 */
export function MobileNav({ permissions }: { permissions: readonly string[] | null }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  // Close when the page is hidden (React Activity keeps it mounted) so it never reopens stale.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  // Widening to desktop hides the button; a modal left open there would keep the page inert.
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) dialogRef.current?.close();
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="-ml-2 flex size-11 items-center justify-center rounded-lg text-ink hover:bg-canvas lg:hidden"
      >
        <MenuIcon className="size-6" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Admin menu"
        // Clicks on the backdrop target the dialog itself; clicks inside hit its content.
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-transparent p-0 backdrop:bg-navy/60"
      >
        <div className="relative h-full">
          <Sidebar permissions={permissions} onNavigate={close} />
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className="absolute top-4 right-2 flex size-11 items-center justify-center rounded-lg text-white hover:bg-navy-elevated focus-visible:outline-white"
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
      </dialog>
    </>
  );
}
