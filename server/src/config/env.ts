import { z } from "zod";

const commaList = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  );

const booleanString = z.enum(["true", "false"]).transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DATABASE_STATEMENT_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(5_000),

  REDIS_URL: z.url({ protocol: /^rediss?$/ }),

  /** Browser origins allowed to send state-changing requests (CSRF origin check). */
  APP_ORIGINS: commaList.pipe(z.array(z.url()).min(1)),
  /**
   * Trusted proxy hops in front of the API. Behind Next.js rewrites with an edge proxy that
   * sets X-Forwarded-For, use 1. The edge MUST overwrite/append X-Forwarded-For.
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),

  /** HMAC key for CSRF tokens. 32+ random characters; rotate to invalidate all CSRF tokens. */
  SESSION_SECRET: z.string().min(32),
  SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(240).default(30),
  SESSION_ABSOLUTE_HOURS: z.coerce.number().int().min(1).max(72).default(12),
  MAX_SESSIONS_PER_USER: z.coerce.number().int().min(1).max(20).default(5),
  /** Login and password-change attempts allowed per client IP per 15 minutes. */
  LOGIN_RATE_LIMIT: z.coerce.number().int().min(1).max(1000).default(10),
  /** Secure cookies (HTTPS only). Defaults to true; may be false only outside production. */
  COOKIE_SECURE: booleanString.optional(),
});

const productionRules = (env: z.infer<typeof envSchema>, ctx: z.RefinementCtx) => {
  if (env.NODE_ENV !== "production") return;
  if (env.COOKIE_SECURE === false) {
    ctx.addIssue({ code: "custom", path: ["COOKIE_SECURE"], message: "must be true in production" });
  }
  if (env.SESSION_SECRET.includes("local-only")) {
    ctx.addIssue({ code: "custom", path: ["SESSION_SECRET"], message: "must not use the development value" });
  }
};

const validatedEnvSchema = envSchema.superRefine(productionRules).transform((env) => ({
  ...env,
  COOKIE_SECURE: env.COOKIE_SECURE ?? env.NODE_ENV === "production",
}));

export type Env = z.infer<typeof validatedEnvSchema>;

/** Parses and validates environment once at startup; fails fast with field names, never values. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = validatedEnvSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment configuration:\n  ${fields.join("\n  ")}`);
  }
  return result.data;
}
