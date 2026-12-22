import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

/** Customer and staff pages are never indexed (PRD NFR-08). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/cart", "/checkout", "/orders", "/track"] }],
    host: publicEnv.siteUrl,
  };
}
