/**
 * Public runtime configuration. NEXT_PUBLIC_* values are inlined at build time, so each must be
 * referenced literally (no dynamic process.env[key] lookups). The API is same-origin (/api), so
 * no API URL is exposed here; see API_INTERNAL_URL in next.config.ts.
 */
function requireUrl(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  try {
    return new URL(value).toString().replace(/\/$/, "");
  } catch {
    throw new Error(`Environment variable ${name} is not a valid URL`);
  }
}

export const publicEnv = {
  siteUrl: requireUrl("NEXT_PUBLIC_SITE_URL", process.env.NEXT_PUBLIC_SITE_URL),
} as const;
