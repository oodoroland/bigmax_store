"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, LockIcon, SignOutIcon } from "@/components/icons";
import type { StaffSession } from "@/lib/api/staff-auth";
import { leaveSignedInArea } from "@/lib/auth/leave-signed-in-area";
import { useSignOut } from "@/lib/auth/staff-auth-mutations";

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  SALES: "Sales",
  INVENTORY: "Inventory",
  FINANCE: "Finance",
  FULFILLMENT: "Fulfillment",
  CATALOG: "Catalog",
};

const MENU_ITEM = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-body-sm font-medium text-ink hover:bg-canvas";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
}

/** Account disclosure in the top bar: who is signed in, change password, sign out. */
export function UserMenu({ user }: { user: StaffSession["user"] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  const { reset: resetSignOut } = signOut;
  // Stay busy after the request settles too, through navigation to sign-in.
  const signingOut = signOut.isPending || signOut.isSuccess || signOut.isError;
  const roleLabel = user.roles.map((role) => ROLE_LABELS[role] ?? role).join(", ");

  // Reset on hide (React Activity keeps the shell mounted after sign-out).
  useLayoutEffect(
    () => () => {
      setOpen(false);
      resetSignOut();
    },
    [resetSignOut],
  );

  // Close on Escape or a press outside the menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleSignOut() {
    if (signingOut) return;
    // Sign-out is idempotent server-side; leave the page even if the request failed.
    signOut.mutate(undefined, { onSettled: () => leaveSignedInArea("/admin/login", queryClient) });
  }


  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls="admin-user-menu"
        className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-left hover:bg-canvas sm:pr-2"
      >
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange text-control text-navy">
          {initials(user.name)}
        </span>
        <span className="hidden sm:block">
          <span className="block text-body-sm font-semibold text-ink">{user.name}</span>
          <span className="block text-small text-ink-muted">{roleLabel}</span>
        </span>
        <span className="sr-only sm:hidden">Account menu for {user.name}</span>
        <ChevronDownIcon className="size-4 text-ink-muted" />
      </button>

      {open ? (
        <div id="admin-user-menu" className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-lg">
          <div className="border-b border-line px-3 pt-1 pb-3">
            <p className="text-body-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-small text-ink-muted">{user.email}</p>
          </div>
          <div className="pt-2">
            <Link href="/admin/change-password" onClick={() => setOpen(false)} className={MENU_ITEM}>
              <LockIcon className="size-5 text-ink-muted" strokeWidth={1.75} />
              Change password
            </Link>
            <button type="button" onClick={handleSignOut} aria-disabled={signingOut || undefined} className={MENU_ITEM}>
              <SignOutIcon className="size-5 text-ink-muted" strokeWidth={1.75} />
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
