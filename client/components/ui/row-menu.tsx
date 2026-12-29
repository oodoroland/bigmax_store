"use client";

import { useEffect, useId, useRef, type ComponentType, type KeyboardEvent } from "react";
import { MoreIcon, type IconProps } from "@/components/icons";

export interface RowMenuItem {
  label: string;
  icon: ComponentType<IconProps>;
  onSelect: () => void;
  tone?: "danger";
}

const MENU_WIDTH = 192;
const ITEM_HEIGHT = 44;
const MENU_PADDING = 10; // py-1 + border
const GAP = 4;

/**
 * "More actions" menu for a list row. Uses the native popover API: it renders in the top layer
 * (never clipped by a table's rounded overflow) and closes on outside click or Escape. Opens below
 * the button, or above it near the bottom of the screen; closes on scroll rather than drifting.
 */
export function RowMenu({ label, items }: { label: string; items: readonly RowMenuItem[] }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!menu || !trigger) return;
    const close = () => menu.hidePopover();

    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      const rect = trigger.getBoundingClientRect();
      const height = items.length * ITEM_HEIGHT + MENU_PADDING;
      const fitsBelow = rect.bottom + GAP + height <= window.innerHeight;
      menu.style.top = `${fitsBelow ? rect.bottom + GAP : Math.max(GAP, rect.top - GAP - height)}px`;
      menu.style.left = `${Math.max(8, rect.right - MENU_WIDTH)}px`;
    };
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === "open") {
        menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
        window.addEventListener("scroll", close, { capture: true, passive: true });
        window.addEventListener("resize", close);
      } else {
        window.removeEventListener("scroll", close, { capture: true });
        window.removeEventListener("resize", close);
      }
    };
    menu.addEventListener("beforetoggle", onBeforeToggle);
    menu.addEventListener("toggle", onToggle);
    return () => {
      menu.removeEventListener("beforetoggle", onBeforeToggle);
      menu.removeEventListener("toggle", onToggle);
      close();
    };
  }, [items.length]);

  const closeAndRefocus = () => {
    menuRef.current?.hidePopover();
    triggerRef.current?.focus();
  };

  // Menu keyboard pattern: arrows and Home/End move between items, Escape returns to the button.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const options = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const index = options.indexOf(document.activeElement as HTMLElement);
    const moves: Record<string, number> = {
      ArrowDown: (index + 1) % options.length,
      ArrowUp: (index - 1 + options.length) % options.length,
      Home: 0,
      End: options.length - 1,
    };
    const target = moves[event.key];
    if (target !== undefined) {
      event.preventDefault();
      options[target]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeAndRefocus();
    } else if (event.key === "Tab") {
      menuRef.current?.hidePopover();
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-label={label}
        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-canvas hover:text-ink"
      >
        <MoreIcon className="size-5" />
      </button>
      <div
        ref={menuRef}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={label}
        onKeyDown={onKeyDown}
        style={{ width: MENU_WIDTH }}
        className="fixed inset-auto m-0 rounded-lg border border-line bg-surface py-1 text-ink shadow-lg"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              // Focus goes back to the row button first, so a dialog opened here returns focus to it.
              closeAndRefocus();
              item.onSelect();
            }}
            className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-body-sm font-medium hover:bg-canvas focus-visible:-outline-offset-2 ${
              item.tone === "danger" ? "text-danger" : "text-ink"
            }`}
          >
            <item.icon className="size-4 shrink-0" />
            {item.label}
          </button>
        ))}
      </div>
    </>
  );
}
