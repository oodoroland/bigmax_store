"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavGroup } from "@/components/admin/shell/nav-group";
import { isActive, visibleNavItems } from "@/components/admin/shell/nav-items";
import { buttonClassName } from "@/components/ui/button";

const ITEM_CLASS = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-body-sm font-medium";

interface SidebarProps {
  /** Null while the session loads: only the logo is shown, so items don't pop in and out. */
  permissions: readonly string[] | null;
  /** Called when a link is followed (closes the mobile drawer). */
  onNavigate?: () => void;
}

/** Navy navigation column. Used fixed on desktop and inside the mobile drawer. */
export function Sidebar({ permissions, onNavigate }: SidebarProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-navy px-4 pt-6 pb-5 text-white">
      <Link href="/admin" onClick={onNavigate} className="w-fit rounded-sm px-2 focus-visible:outline-white">
        <Image src="/brand/bigmax-logo-dark.svg" alt="BigMax admin home" width={160} height={52} unoptimized loading="eager" className="h-auto w-40" />
      </Link>

      <nav aria-label="Admin" className="scrollbar-on-navy -mr-3 mt-8 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1.5">
        {permissions ? (
          <ul className="space-y-1">
            {visibleNavItems(permissions).map((item) => (
              <li key={item.label}>
                {item.children ? (
                  <NavGroup item={item} pathname={pathname} onNavigate={onNavigate} />
                ) : item.href ? (
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive(pathname, item.href) ? "page" : undefined}
                    className={
                      `${ITEM_CLASS} transition-colors focus-visible:outline-white ` +
                      "text-white/85 hover:bg-navy-elevated hover:text-white " +
                      "aria-[current=page]:bg-orange aria-[current=page]:font-semibold aria-[current=page]:text-navy"
                    }
                  >
                    <item.icon className="size-5 shrink-0" strokeWidth={1.75} />
                    {item.label}
                  </Link>
                ) : (
                  <span aria-disabled="true" className={`${ITEM_CLASS} text-white/50`}>
                    <item.icon className="size-5 shrink-0" strokeWidth={1.75} />
                    {item.label}
                    <span className="ml-auto text-small">Soon</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </nav>

      <Link href="/" onClick={onNavigate} className={`${buttonClassName({ variant: "secondary" })} mt-6 w-full focus-visible:outline-white`}>
        View store
      </Link>
    </div>
  );
}
