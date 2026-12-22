import type { RequestHandler } from "express";
import { AppError } from "../../shared/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SAME_SITE_FETCH = new Set(["same-origin", "none"]);

/**
 * First CSRF layer for every state-changing request (including login, which has no session yet):
 * browsers always send Origin on cross-origin POST/PATCH/DELETE, so a foreign or "null" Origin is
 * rejected. Requests without Origin and Sec-Fetch-Site come from non-browser clients, which cannot
 * carry a victim's cookies, so they pass here and still face authentication + CSRF token checks.
 */
export function originGuard(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins.map((origin) => new URL(origin).origin));
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get("origin");
    if (origin !== undefined) {
      return allowed.has(origin) ? next() : next(new AppError("CSRF_REJECTED", "Request origin is not allowed."));
    }
    const fetchSite = req.get("sec-fetch-site");
    if (fetchSite !== undefined && !SAME_SITE_FETCH.has(fetchSite)) {
      return next(new AppError("CSRF_REJECTED", "Cross-site requests are not allowed."));
    }
    next();
  };
}

/** Admin/account responses contain personal data and must never be cached by browsers or proxies. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};
