import Image from "next/image";
import Link from "next/link";
import { BrandPanel } from "@/components/auth/brand-panel";
import { ArrowLeftIcon } from "@/components/icons";

/**
 * Split layout for staff sign-in screens: brand photo on the left from 1024px, form on the right.
 * Below that (phones, tablets in portrait) a single column with the light logo on top.
 */
export default function StaffAuthLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh">
      <BrandPanel />

      <div className="relative flex min-w-0 flex-1 flex-col px-5 pt-3 pb-6 sm:px-8 lg:px-10 lg:pt-0">
        <header className="flex items-center justify-between gap-4 lg:absolute lg:top-4 lg:right-6">
          <Image
            src="/brand/bigmax-logo-light.svg"
            alt="BigMax Phones & Accessories"
            width={128}
            height={42}
            unoptimized
            loading="eager"
            className="h-auto w-32 lg:hidden"
          />
          <Link
            href="/"
            className="-mr-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-control text-ink hover:text-orange-text"
          >
            <ArrowLeftIcon className="size-5" strokeWidth={1.75} />
            Back to store
          </Link>
        </header>

        <main className="flex flex-1 flex-col justify-center py-10 lg:py-16">
          <div className="mx-auto w-full max-w-100">{children}</div>
        </main>

        <footer className="text-center text-body-sm text-ink-muted">
          Need help signing in? Contact your administrator.
        </footer>
      </div>
    </div>
  );
}
