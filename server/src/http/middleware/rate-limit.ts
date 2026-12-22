import type { RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { RedisStore, type RedisReply } from "rate-limit-redis";
import type { Redis } from "ioredis";
import { AppError } from "../../shared/errors.js";

export interface RateLimitOptions {
  /** Unique name; becomes part of the Redis key prefix. */
  name: string;
  windowMs: number;
  limit: number;
  /**
   * When Redis is unavailable: true lets requests through (availability first, used for
   * browsing); false rejects with 503 (security first, used for login/password reset).
   */
  failOpen: boolean;
}

/**
 * Redis-backed fixed-window limiter. Redis is used because counters must be shared across
 * API instances and expire automatically; losing them on restart is harmless (ADR-015).
 */
export function createRateLimiter(redis: Redis, options: RateLimitOptions): RequestHandler {
  const limiter = rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    passOnStoreError: options.failOpen,
    store: new RedisStore({
      prefix: `rl:${options.name}:`,
      sendCommand: (command: string, ...args: string[]) =>
        redis.call(command, ...args) as Promise<RedisReply>,
    }),
    handler: (_req, _res, next) => {
      next(new AppError("RATE_LIMITED", "Too many requests. Please wait and try again."));
    },
  });

  // With failOpen=false a store outage surfaces as a raw error; report it as a retryable 503.
  return (req, res, next) => {
    void limiter(req, res, (error?: unknown) => {
      if (error === undefined || error instanceof AppError) return next(error);
      req.log.warn({ err: error, limiter: options.name }, "rate limit store unavailable");
      next(new AppError("SERVICE_UNAVAILABLE", "Service temporarily unavailable. Please retry shortly."));
    });
  };
}
