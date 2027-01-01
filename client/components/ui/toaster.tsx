"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { CheckIcon, CloseIcon, ExclamationIcon } from "@/components/icons";
import { getServerToasts, getToasts, subscribeToasts, toast, type Toast } from "@/lib/toast";

const DURATION_MS = 5000;
/** When a toast is due but held (hovered, focused, tab hidden), check again after this long. */
const RECHECK_MS = 1500;

/**
 * Whether staff may be reading the toasts. Read from the live DOM when a timer fires rather than
 * tracked with enter/leave events, which never fire when the toast under the pointer is removed.
 */
function isHeld(list: HTMLElement | null): boolean {
  if (document.hidden) return true;
  return list !== null && (list.matches(":hover") || list.contains(document.activeElement));
}

function ToastItem({ item, listRef }: { item: Toast; listRef: RefObject<HTMLOListElement | null> }) {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      if (isHeld(listRef.current)) timer = setTimeout(expire, RECHECK_MS);
      else toast.dismiss(item.id);
    };
    timer = setTimeout(expire, DURATION_MS);
    return () => clearTimeout(timer);
  }, [item.id, listRef]);

  const success = item.tone === "success";
  const Icon = success ? CheckIcon : ExclamationIcon;
  // Navy, not white: a light toast disappears against the light admin page.
  return (
    <li className="pointer-events-auto flex w-full animate-toast-in items-start gap-3 rounded-xl bg-navy py-2 pr-2 pl-4 shadow-xl">
      <span className={`mt-2 flex size-6 shrink-0 items-center justify-center rounded-full text-white ${success ? "bg-success" : "bg-danger"}`}>
        <Icon className="size-4" strokeWidth={3} />
      </span>
      <p className="min-w-0 flex-1 py-2 text-body-sm font-medium break-words text-white">{item.message}</p>
      <button
        type="button"
        onClick={() => toast.dismiss(item.id)}
        aria-label="Dismiss notification"
        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-navy-elevated hover:text-white focus-visible:outline-white"
      >
        <CloseIcon className="size-4" />
      </button>
    </li>
  );
}

/**
 * Renders the toast queue: bottom-centre on phones (near the thumb, clear of the top bar),
 * bottom-right from md. The live region is always mounted so new messages are announced.
 * A toast closes after 5s, but not while the pointer or focus is on the toasts or the tab is hidden.
 */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);
  const listRef = useRef<HTMLOListElement>(null);
  return (
    <section
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:justify-end"
    >
      <ol ref={listRef} role="status" aria-live="polite" className="flex w-full max-w-sm flex-col gap-2">
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} listRef={listRef} />
        ))}
      </ol>
    </section>
  );
}
