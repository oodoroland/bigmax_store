import express, { Router, type Express } from "express";
import helmet from "helmet";
import type { Redis } from "ioredis";
import type { Env } from "./config/env.js";
import type { Database } from "./infrastructure/database.js";
import type { Logger } from "./infrastructure/logger.js";
import { requestLogger } from "./http/middleware/request-logger.js";
import { errorHandler, notFoundHandler } from "./http/middleware/error-handler.js";
import { originGuard } from "./http/middleware/origin-guard.js";
import { createRateLimiter } from "./http/middleware/rate-limit.js";
import { healthRouter } from "./http/routes/health.js";
import { adminRoutes } from "./http/routes/admin/index.js";

export interface AppDependencies {
  env: Env;
  db: Database;
  redis: Redis;
  logger: Logger;
}

const JSON_BODY_LIMIT = "100kb";

/**
 * Same-origin deployment: browsers reach this API through Next.js rewrites (/api/* on the site
 * origin), so no CORS is configured. Cross-origin browser calls are refused by the browser and
 * state-changing ones additionally by originGuard.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", deps.env.TRUST_PROXY_HOPS);
  app.set("query parser", "simple");

  app.use(requestLogger(deps.logger));
  app.use(helmet());

  app.use("/health", healthRouter(deps));

  const api = Router();
  api.use(originGuard(deps.env.APP_ORIGINS));
  api.use(express.json({ limit: JSON_BODY_LIMIT, strict: true }));
  api.use(createRateLimiter(deps.redis, { name: "api", windowMs: 60_000, limit: 300, failOpen: true }));
  api.use("/admin", adminRoutes(deps));
  app.use("/api/v1", api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
