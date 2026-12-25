import { AdminShell } from "@/components/admin/shell/admin-shell";

export default function AdminShellLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>;
}
