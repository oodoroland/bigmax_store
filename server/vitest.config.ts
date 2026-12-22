import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

// CI provides env vars directly; locally fall back to .env.test (docker compose databases).
if (existsSync(".env.test") && !process.env.CI) process.loadEnvFile(".env.test");

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    // Integration tests share one database; run files sequentially to keep assertions deterministic.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
