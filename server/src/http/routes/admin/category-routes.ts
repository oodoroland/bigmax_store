import { Router } from "express";
import { parseInput } from "../../../shared/validation.js";
import { requestContext } from "../../../shared/request-context.js";
import { requireAuth } from "../../../modules/identity/auth-context.js";
import { deleteQuerySchema, listQuerySchema, versionBodySchema } from "../../../modules/catalog/catalog-fields.js";
import {
  createCategorySchema,
  reorderCategoriesSchema,
  updateCategorySchema,
} from "../../../modules/catalog/category-schemas.js";
import { getCategory, listCategories } from "../../../modules/catalog/category-queries.js";
import {
  archiveCategory,
  createCategory,
  deleteCategory,
  reorderCategories,
  restoreCategory,
  updateCategory,
} from "../../../modules/catalog/category-service.js";
import { requirePermission, type AuthMiddlewareDeps } from "../../middleware/authenticate.js";
import { idParam } from "../../params.js";

/** /api/v1/admin/catalog/categories. Reads need catalog.read, changes catalog.write. */
export function categoryRoutes(deps: AuthMiddlewareDeps): Router {
  const { db } = deps;
  const router = Router();
  const canRead = requirePermission(deps, "catalog.read");
  const canWrite = requirePermission(deps, "catalog.write");

  router.get("/", canRead, async (req, res) => {
    const query = parseInput(listQuerySchema, req.query);
    res.json(await listCategories(db, query));
  });

  router.get("/:id", canRead, async (req, res) => {
    res.json(await getCategory(db, idParam(req.params.id, "Category")));
  });

  router.post("/", canWrite, async (req, res) => {
    const body = parseInput(createCategorySchema, req.body);
    res.status(201).json(await createCategory(db, requireAuth(req), body, requestContext(req)));
  });

  router.post("/reorder", canWrite, async (req, res) => {
    const body = parseInput(reorderCategoriesSchema, req.body);
    await reorderCategories(db, requireAuth(req), body, requestContext(req));
    res.status(204).end();
  });

  router.patch("/:id", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Category");
    const patch = parseInput(updateCategorySchema, req.body);
    res.json(await updateCategory(db, requireAuth(req), id, patch, requestContext(req)));
  });

  router.post("/:id/archive", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Category");
    const { expectedVersion } = parseInput(versionBodySchema, req.body);
    res.json(await archiveCategory(db, requireAuth(req), id, expectedVersion, requestContext(req)));
  });

  router.post("/:id/restore", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Category");
    const { expectedVersion } = parseInput(versionBodySchema, req.body);
    res.json(await restoreCategory(db, requireAuth(req), id, expectedVersion, requestContext(req)));
  });

  router.delete("/:id", canWrite, async (req, res) => {
    const id = idParam(req.params.id, "Category");
    const { expectedVersion } = parseInput(deleteQuerySchema, req.query);
    await deleteCategory(db, requireAuth(req), id, expectedVersion, requestContext(req));
    res.status(204).end();
  });

  return router;
}
