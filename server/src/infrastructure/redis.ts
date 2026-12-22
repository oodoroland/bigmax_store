import { Redis } from "ioredis";
import type { Env } from "../config/env.js";
import type { Logger } from "./logger.js";

/**
 * Redis holds disposable data only (rate-limit counters, read-through cache).
 * It is never the source of truth for stock, money, sessions or idempotency (§2, ADR-015).
 *
 * Commands fail fast when disconnected (no offline queue) so callers can degrade
 * instead of stalling requests behind a dead connection.
 */
export function createRedis(env: Env, logger: Logger): Redis {
  const redis = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 3_000,
    commandTimeout: 1_000,
    retryStrategy: (attempt) => Math.min(attempt * 200, 5_000),
  });
  redis.on("error", (error: Error) => logger.warn({ err: error }, "redis error"));
  redis.on("ready", () => logger.info("redis ready"));
  return redis;
}
