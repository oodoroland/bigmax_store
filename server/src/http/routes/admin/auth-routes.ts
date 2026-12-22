import { Router, type RequestHandler } from "express";
import { parseInput } from "../../../shared/validation.js";
import { requestContext } from "../../../shared/request-context.js";
import { login, logout, logoutAll, type AuthDeps } from "../../../modules/identity/auth-service.js";
import { requireAuth } from "../../../modules/identity/auth-context.js";
import { loginSchema } from "../../../modules/identity/schemas.js";
import { isWellFormedSessionToken } from "../../../modules/identity/session-tokens.js";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "../../session-cookie.js";

export interface AuthRouteDeps extends AuthDeps {
  loginLimiter: RequestHandler;
  authenticated: RequestHandler[];
}

export function authRoutes(deps: AuthRouteDeps): Router {
  const router = Router();
  const { env } = deps;

  router.post("/login", deps.loginLimiter, async (req, res) => {
    const body = parseInput(loginSchema, req.body);
    const existing = readSessionToken(req, env);
    const issued = await login(deps, {
      email: body.email,
      password: body.password,
      existingToken: isWellFormedSessionToken(existing) ? existing : null,
      context: requestContext(req),
    });
    setSessionCookie(res, env, issued.token);
    res.json(issued.view);
  });

  /** Works without a valid session so a stale browser can always clear its cookie. */
  router.post("/logout", async (req, res) => {
    const token = readSessionToken(req, env);
    if (isWellFormedSessionToken(token)) await logout(deps, token, requestContext(req));
    clearSessionCookie(res, env);
    res.status(204).end();
  });

  router.post("/logout-all", ...deps.authenticated, async (req, res) => {
    const revokedSessions = await logoutAll(deps, requireAuth(req), requestContext(req));
    clearSessionCookie(res, env);
    res.json({ revokedSessions });
  });

  return router;
}
