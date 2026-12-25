"use client";

import { useEffect, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { MobileNav } from "@/components/admin/shell/mobile-nav";
import { Sidebar } from "@/components/admin/shell/sidebar";
import { UserMenu } from "@/components/admin/shell/user-menu";
import { BrandLoader } from "@/components/ui/brand-loader";
import { FormAlert } from "@/components/ui/form-alert";
import { toDisplayError } from "@/lib/api/error-message";
import { isAuthRedirectError, useStaffSession } from "@/lib/auth/use-staff-session";

/**
 * Signed-in admin frame: fixed navy sidebar from 1024px, a drawer below that, and a top bar with
 * the account menu. Page content renders only once the session is confirmed; a missing session
 * redirects to sign-in and a temporary password redirects to the change-password screen.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const sessionQuery = useStaffSession();
  const mustChangePassword = sessionQuery.data?.user.mustChangePassword === true;

  useEffect(() => {
    if (mustChangePassword) router.replace("/admin/change-password");
  }, [mustChangePassword, router]);

  const session = mustChangePassword ? null : (sessionQuery.data ?? null);
  const permissions = session?.user.permissions ?? null;

  // App start: the navigation depends on permissions, so show the branded loader on its own
  // rather than a half-built frame. Signed out or temporary password: a full page load to sign-in
  // or change-password is already under way (QueryProvider), so keep the loader up until it lands.
  if (!session && (!sessionQuery.isError || isAuthRedirectError(sessionQuery.error))) {
    return (
      <div className="grid min-h-dvh w-full place-items-center px-5">
        <BrandLoader label="Loading your account…" />
      </div>
    );
  }

  let content: ReactNode = children;
  if (!session) {
    const display = toDisplayError(sessionQuery.error);
    content = <FormAlert message={display.message} requestId={display.requestId} />;
  }

  return (
    <div className="min-h-dvh w-full lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <Sidebar permissions={permissions} />
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-surface px-5 sm:px-8">
          <MobileNav permissions={permissions} />
          <Image
            src="/brand/bigmax-logo-light.svg"
            alt="BigMax"
            width={112}
            height={36}
            unoptimized
            loading="eager"
            className="h-auto w-28 lg:hidden"
          />
          <div className="ml-auto">{session ? <UserMenu user={session.user} /> : null}</div>
        </header>

        <main className="flex-1 px-5 py-6 sm:px-8 lg:py-8">{content}</main>
      </div>
    </div>
  );
}
