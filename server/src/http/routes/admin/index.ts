import { Router } from "express";
import type { Redis } from "ioredis";
import type { Env } from "../../../config/env.js";
import type { Database } from "../../../infrastructure/database.js";
import type { Logger } from "../../../infrastructure/logger.js";
import {
  authenticate,
  requireCsrfToken,
  requireCurrentPassword,
  requirePermission,
} from "../../middleware/authenticate.js";
import { noStore } from "../../middleware/origin-guard.js";
import { createRateLimiter } from "../../middleware/rate-limit.js";
import { authRoutes } from "./auth-routes.js";
import { brandRoutes } from "./brand-routes.js";
import { categoryRoutes } from "./category-routes.js";
import { meRoutes } from "./me-routes.js";
import { staffRoutes } from "./staff-routes.js";

export interface AdminDeps {
  env: Env;
  db: Database;
  redis: Redis;
  logger: Logger;
}

const FIFTEEN_MINUTES = 15 * 60_000;

/**
 * /api/v1/admin. Middleware order matters:
 *   no-store → [public auth routes] → authenticate → CSRF token → [own account]
 *   → temporary-password gate → per-route permission
 */
export function adminRoutes(deps: AdminDeps): Router {
  const router = Router();
  // Credential endpoints fail closed: without Redis we cannot bound brute force by IP.
  const credentialLimiter = (name: string) =>
    createRateLimiter(deps.redis, { name, windowMs: FIFTEEN_MINUTES, limit: deps.env.LOGIN_RATE_LIMIT, failOpen: false });
  const authenticated = [authenticate(deps), requireCsrfToken(deps.env)];

  router.use(noStore);
  router.use("/auth", authRoutes({ ...deps, loginLimiter: credentialLimiter("login"), authenticated }));

  router.use(...authenticated);
  router.use("/me", meRoutes({ ...deps, passwordLimiter: credentialLimiter("password-change") }));

  router.use(requireCurrentPassword);
  router.use("/staff", requirePermission(deps, "staff.manage"), staffRoutes(deps));
  router.use("/catalog/categories", categoryRoutes(deps));
  router.use("/catalog/brands", brandRoutes(deps));

  return router;
}
