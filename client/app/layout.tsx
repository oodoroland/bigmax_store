import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { publicEnv } from "@/lib/env";
import "./globals.css";

// UI typeface (design guide): one variable font covering weights 400-700, self-hosted by next/font
// (no third-party request at runtime), with a metric-matched fallback so the swap causes no layout
// shift. The storefront heading font (Plus Jakarta Sans) is added with the first storefront page.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.siteUrl),
  title: { default: "BigMax", template: "%s | BigMax" },
  description: "Phones and accessories in Liberia, with delivery or store pickup.",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1d33",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
