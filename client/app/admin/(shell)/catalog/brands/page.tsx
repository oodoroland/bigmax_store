import type { Metadata } from "next";
import { BrandsScreen } from "@/components/admin/brands/brands-screen";

export const metadata: Metadata = { title: "Brands" };

/** AdminShell renders content only after the browser confirms the session (see app/admin/(shell)/page.tsx). */
export const instant = false;

export default function BrandsPage() {
  return <BrandsScreen />;
}
