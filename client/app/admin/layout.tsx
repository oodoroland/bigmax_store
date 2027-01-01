import type { Metadata } from "next";
import { QueryProvider } from "@/components/providers/query-provider";
import { Toaster } from "@/components/ui/toaster";

/** Staff area: never indexed or shown in search results, even if a URL leaks (PRD NFR-08). */
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | BigMax Admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <QueryProvider>
      {children}
      <Toaster />
    </QueryProvider>
  );
}
