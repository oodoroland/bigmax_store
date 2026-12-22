import { Router } from "express";
import type { Redis } from "ioredis";
import type { Database } from "../../infrastructure/database.js";

const CHECK_TIMEOUT_MS = 1_000;

type CheckStatus = "up" | "down";

async function check(probe: () => Promise<unknown>): Promise<CheckStatus> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("health check timeout")), CHECK_TIMEOUT_MS);
  });
  try {
    await Promise.race([probe(), timeout]);
    return "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}

/**
 * live: process is running (restart if failing).
 * ready: can serve traffic. PostgreSQL is required. Redis is not: without it the API runs
 * degraded (rate limits fail open/closed per route, cache is bypassed), so it is reported
 * but does not remove the instance from the load balancer.
 */
export function healthRouter(deps: { db: Database; redis: Redis }): Router {
  const router = Router();

  router.get("/live", (_req, res) => {
    res.json({ status: "ok" });
  });

  router.get("/ready", async (_req, res) => {
    const [database, redis] = await Promise.all([
      check(() => deps.db.$queryRaw`SELECT 1`),
      check(() => deps.redis.ping()),
    ]);
    const status = database === "down" ? "unavailable" : redis === "down" ? "degraded" : "ok";
    res.status(database === "down" ? 503 : 200).json({ status, checks: { database, redis } });
  });

  return router;
}
