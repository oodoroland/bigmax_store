"use client";

import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { leaveSignedInArea } from "@/lib/auth/leave-signed-in-area";
import { createQueryClient } from "@/lib/query/query-client";

/** Admin-only (mounted in app/admin/layout.tsx), so storefront pages don't download it. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => {
    const client = createQueryClient({
      // Called once per failed request; leaveSignedInArea makes repeats a no-op.
      onUnauthenticated: () => leaveSignedInArea("/admin/login", client),
      onPasswordChangeRequired: () => leaveSignedInArea("/admin/change-password", client),
    });
    return client;
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
