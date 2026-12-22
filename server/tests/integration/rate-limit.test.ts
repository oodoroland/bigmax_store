import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express, { type Express } from "express";
import request from "supertest";
import { Redis } from "ioredis";
import { pino } from "pino";
import { createRateLimiter } from "../../src/http/middleware/rate-limit.js";
import { errorHandler } from "../../src/http/middleware/error-handler.js";
import { requestLogger } from "../../src/http/middleware/request-logger.js";

const logger = pino({ level: "silent" });

function appWith(redis: Redis, failOpen: boolean, name: string): Express {
  const app = express();
  app.use(requestLogger(logger));
  app.use(createRateLimiter(redis, { name, windowMs: 60_000, limit: 2, failOpen }));
  app.get("/", (_req, res) => {
    res.json({ ok: true });
  });
  app.use(errorHandler);
  return app;
}

let liveRedis: Redis;
let deadRedis: Redis;

beforeAll(async () => {
  liveRedis = new Redis(process.env.REDIS_URL ?? "", { lazyConnect: true });
  await liveRedis.connect();
  await liveRedis.flushdb();
  // Nothing listens on port 1: simulates a Redis outage.
  deadRedis = new Redis("redis://127.0.0.1:1", {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });
  deadRedis.on("error", () => undefined);
});

afterAll(async () => {
  await liveRedis.quit();
  deadRedis.disconnect();
});

describe("createRateLimiter", () => {
  it("returns RATE_LIMITED after the limit is exceeded, shared via Redis", async () => {
    const app = appWith(liveRedis, true, "test-limit");
    await request(app).get("/").expect(200);
    await request(app).get("/").expect(200);
    const res = await request(app).get("/");
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("RATE_LIMITED");
    expect(res.headers["retry-after"]).toBeDefined();

    // A second app instance sees the same counter (multi-instance correctness).
    await request(appWith(liveRedis, true, "test-limit")).get("/").expect(429);
  });

  it("fails open when Redis is down and failOpen is true", async () => {
    await request(appWith(deadRedis, true, "test-open")).get("/").expect(200);
  });

  it("fails closed with SERVICE_UNAVAILABLE when Redis is down and failOpen is false", async () => {
    const res = await request(appWith(deadRedis, false, "test-closed")).get("/");
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("SERVICE_UNAVAILABLE");
  });
});
