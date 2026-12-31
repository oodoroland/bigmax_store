import { Router } from "express";
import { parseInput } from "../../../shared/validation.js";
import { requestContext } from "../../../shared/request-context.js";
import { requireAuth } from "../../../modules/identity/auth-context.js";
import { deleteQuerySchema, listQuerySchema, versionBodySchema } from "../../../modules/catalog/catalog-fields.js";
import { createBrandSchema, reorderBrandsSchema, updateBrandSchema } from "../../../modules/catalog/brand-schemas.js";
import { getBrand, listBrands } from "../../../modules/catalog/brand-queries.js";
import {
  archiveBrand,
  createBrand,
  deleteBrand,
  reorderBrands,
  restoreBrand,
  updateBrand,
} from "../../../modules/catalog/brand-service.js";
import { requirePermission, type AuthMiddlewareDeps } from "../../middleware/authenticate.js";
import { idParam } from "../../params.js";

/** /api/v1/admin/catalog/brands. Reads need catalog.read, changes catalog.write. */
export function brandRoutes(deps: AuthMiddlewareDeps): Router {
  const { db } = deps;
  const router = Router();
  const canRead = requirePermission(deps, "catalog.read");
  const canWrite = requirePermission(deps, "catalog.write");

  router.get("/", canRead, async (req, res) => {
    res.json(await listBrands(db, parseInput(listQuerySchema, req.query)));
  });

  router.get("/:id", canRead, async (req, res) => {
    res.json(await getBrand(db, idParam(req.params.id, "Brand")));
  });

  router.post("/", canWrite, async (req, res) => {
    const body = parseInput(createBrandSchema, req.body);
    res.status(201).json(await createBrand(db, requireAuth(req), body, requestContext(req)));
  });

  router.post("/reorder", canWrite, async (req, res) => {
    const body = parseInput(reorderBrandsSchema, req.body);
    await reorderBrands(db, requireAuth(req), body, requestContext(req));
    res.status(204).end();
  });

  router.patch("/:id", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Brand");
    const patch = parseInput(updateBrandSchema, req.body);
    res.json(await updateBrand(db, requireAuth(req), id, patch, requestContext(req)));
  });

  router.post("/:id/archive", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Brand");
    const { expectedVersion } = parseInput(versionBodySchema, req.body);
    res.json(await archiveBrand(db, requireAuth(req), id, expectedVersion, requestContext(req)));
  });

  router.post("/:id/restore", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Brand");
    const { expectedVersion } = parseInput(versionBodySchema, req.body);
    res.json(await restoreBrand(db, requireAuth(req), id, expectedVersion, requestContext(req)));
  });

  router.delete("/:id", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Brand");
    const { expectedVersion } = parseInput(deleteQuerySchema, req.query);
    await deleteBrand(db, requireAuth(req), id, expectedVersion, requestContext(req));
    res.status(204).end();
  });

  return router;
}
