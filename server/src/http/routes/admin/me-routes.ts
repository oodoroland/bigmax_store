import { Router, type RequestHandler } from "express";
import { parseInput } from "../../../shared/validation.js";
import { requestContext } from "../../../shared/request-context.js";
import { changePassword, revokeOwnSession } from "../../../modules/identity/account-service.js";
import { requireAuth } from "../../../modules/identity/auth-context.js";
import { buildSessionView, type AuthDeps } from "../../../modules/identity/auth-service.js";
import { changePasswordSchema } from "../../../modules/identity/schemas.js";
import { listActiveSessions } from "../../../modules/identity/session-store.js";
import { clearSessionCookie, setSessionCookie } from "../../session-cookie.js";
import { idParam } from "../../params.js";

/** The signed-in staff member's own account. Reachable while a password change is pending. */
export function meRoutes(deps: AuthDeps & { passwordLimiter: RequestHandler }): Router {
  const router = Router();
  const { env, db } = deps;

  router.get("/", (req, res) => {
    res.json(buildSessionView(env, requireAuth(req)));
  });

  router.post("/password", deps.passwordLimiter, async (req, res) => {
    const body = parseInput(changePasswordSchema, req.body);
    const issued = await changePassword(deps, requireAuth(req), { ...body, context: requestContext(req) });
    setSessionCookie(res, env, issued.token);
    res.json(issued.view);
  });

  router.get("/sessions", async (req, res) => {
    const auth = requireAuth(req);
    const items = await listActiveSessions(db, auth.userId, env.SESSION_IDLE_MINUTES);
    res.json({ items: items.map((session) => ({ ...session, current: session.id === auth.sessionId })) });
  });

  router.delete("/sessions/:id", async (req, res) => {
    const auth = requireAuth(req);
    const sessionId = idParam(req.params.id, "Session");
    await revokeOwnSession(deps, auth, sessionId, requestContext(req));
    if (sessionId === auth.sessionId) clearSessionCookie(res, env);
    res.status(204).end();
  });

  return router;
}
