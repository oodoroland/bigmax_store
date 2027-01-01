"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@/components/icons";
import { isActive, type NavItem } from "@/components/admin/shell/nav-items";

const ITEM_CLASS = "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-body-sm font-medium";

interface NavGroupProps {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}

/**
 * A sidebar section with sub-pages (Products › Categories, Brands…). Starts open when one of its
 * pages is current; the header is highlighted then, as in the mockup, and the page link carries
 * aria-current.
 */
export function NavGroup({ item: { label, icon: Icon, children = [] }, pathname, onNavigate }: NavGroupProps) {
  const listId = useId();
  const containsCurrent = children.some((child) => child.href && isActive(pathname, child.href));
  const [open, setOpen] = useState(containsCurrent);
  const expanded = open || containsCurrent;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!expanded)}
        aria-expanded={expanded}
        aria-controls={listId}
        className={
          `${ITEM_CLASS} text-left transition-colors focus-visible:outline-white ` +
          (containsCurrent ? "bg-orange font-semibold text-navy" : "text-white/85 hover:bg-navy-elevated hover:text-white")
        }
      >
        <Icon className="size-5 shrink-0" strokeWidth={1.75} />
        {label}
        <ChevronDownIcon className={`ml-auto size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>

      <ul id={listId} hidden={!expanded} className="mt-1 space-y-0.5 pl-6">
        {children.map((child) => {
          const current = child.href ? isActive(pathname, child.href) : false;
          const dot = <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${current ? "bg-orange" : "bg-white/40"}`} />;
          return (
            <li key={child.label}>
              {child.href ? (
                <Link
                  href={child.href}
                  onClick={onNavigate}
                  aria-current={current ? "page" : undefined}
                  className={
                    `${ITEM_CLASS} transition-colors focus-visible:outline-white hover:bg-navy-elevated ` +
                    (current ? "font-semibold text-white" : "text-white/80 hover:text-white")
                  }
                >
                  {dot}
                  {child.label}
                </Link>
              ) : (
                <span aria-disabled="true" className={`${ITEM_CLASS} text-white/50`}>
                  {dot}
                  {child.label}
                  <span className="ml-auto text-small">Soon</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
