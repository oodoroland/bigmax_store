import { Router } from "express";
import type { Database } from "../../../infrastructure/database.js";
import { parseInput } from "../../../shared/validation.js";
import { pageQuerySchema } from "../../../shared/pagination.js";
import { requestContext } from "../../../shared/request-context.js";
import { requireAuth } from "../../../modules/identity/auth-context.js";
import { createStaffSchema, updateStaffSchema } from "../../../modules/identity/schemas.js";
import { getStaff, listStaff } from "../../../modules/identity/staff-queries.js";
import {
  createStaff,
  resetStaffPassword,
  revokeStaffSessions,
  updateStaff,
} from "../../../modules/identity/staff-service.js";
import { idParam } from "../../params.js";

/** Mounted behind requirePermission("staff.manage"). */
export function staffRoutes({ db }: { db: Database }): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    const page = parseInput(pageQuerySchema, req.query);
    res.json(await listStaff(db, requireAuth(req).businessId, page));
  });

  router.get("/:id", async (req, res) => {
    res.json(await getStaff(db, requireAuth(req).businessId, idParam(req.params.id, "Staff member")));
  });

  router.post("/", async (req, res) => {
    const body = parseInput(createStaffSchema, req.body);
    res.status(201).json(await createStaff(db, requireAuth(req), body, requestContext(req)));
  });

  router.patch("/:id", async (req, res) => {
    const userId = idParam(req.params.id, "Staff member");
    const patch = parseInput(updateStaffSchema, req.body);
    res.json(await updateStaff(db, requireAuth(req), userId, patch, requestContext(req)));
  });

  router.post("/:id/reset-password", async (req, res) => {
    const userId = idParam(req.params.id, "Staff member");
    res.json(await resetStaffPassword(db, requireAuth(req), userId, requestContext(req)));
  });

  router.post("/:id/revoke-sessions", async (req, res) => {
    const userId = idParam(req.params.id, "Staff member");
    res.json({ revokedSessions: await revokeStaffSessions(db, requireAuth(req), userId, requestContext(req)) });
  });

  return router;
}
