import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

/**
 * Same-origin API (ADR-016): the browser calls /api/* on this origin and Next.js proxies it to the
 * API server. Session cookies stay first-party and no CORS is needed. API_INTERNAL_URL is a
 * server-only address (e.g. a private network host), never exposed to the browser.
 */
function apiInternalUrl(): string {
  const value = process.env.API_INTERNAL_URL ?? (isDev ? "http://localhost:4000" : undefined);
  if (!value) throw new Error("Missing required environment variable API_INTERNAL_URL");
  return new URL(value).origin;
}

/**
 * Static CSP (no nonce). A nonce-based CSP forces every page to render dynamically, which
 * would defeat static/partial prerendering and hurt mobile LCP (PRD NFR-03). 'unsafe-inline'
 * for scripts is required by Next's inline bootstrap without nonces; revisit with SRI when stable.
 * Add the media CDN / object-storage origin to img-src when product media is wired up.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: true,
  images: {
    formats: ["image/avif", "image/webp"],
    // Tuned for phone-first layouts; avoids generating oversized variants.
    deviceSizes: [360, 414, 640, 768, 1024, 1280, 1536],
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiInternalUrl()}/api/:path*` }];
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
