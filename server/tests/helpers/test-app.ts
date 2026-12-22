import type { Express } from "express";
import { loadEnv, type Env } from "../../src/config/env.js";
import { createApp } from "../../src/app.js";
import { createDatabase, type Database } from "../../src/infrastructure/database.js";
import { createLogger } from "../../src/infrastructure/logger.js";
import { createRedis } from "../../src/infrastructure/redis.js";
import type { Redis } from "ioredis";

export interface TestContext {
  app: Express;
  env: Env;
  db: Database;
  redis: Redis;
  close: () => Promise<void>;
}

/** Builds the real app against the docker test database and Redis. */
export async function createTestContext(overrides: Partial<NodeJS.ProcessEnv> = {}): Promise<TestContext> {
  const env = loadEnv({ ...process.env, ...overrides });
  const logger = createLogger(env);
  const db = createDatabase(env);
  const redis = createRedis(env, logger);
  // Mirror server startup: warm the pool so the first request does not pay connection cost.
  await db.$connect().catch(() => undefined);
  await db.$queryRaw`SELECT 1`.catch(() => undefined);
  await redis.connect().catch(() => undefined);
  await redis.flushdb().catch(() => undefined);

  return {
    app: createApp({ env, db, redis, logger }),
    env,
    db,
    redis,
    close: async () => {
      await db.$disconnect();
      redis.disconnect();
    },
  };
}
