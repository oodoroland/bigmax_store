import { existsSync } from "node:fs";
import { defineConfig, env } from "prisma/config";

// Env is loaded by the shell/CI in production; .env is a local-development convenience.
if (existsSync(".env") && !process.env.DATABASE_URL) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DATABASE_URL") },
});
