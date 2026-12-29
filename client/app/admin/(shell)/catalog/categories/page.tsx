import type { Metadata } from "next";
import { CategoriesScreen } from "@/components/admin/categories/categories-screen";

export const metadata: Metadata = { title: "Categories" };

/** AdminShell renders content only after the browser confirms the session (see app/admin/(shell)/page.tsx). */
export const instant = false;

export default function CategoriesPage() {
  return <CategoriesScreen />;
}
