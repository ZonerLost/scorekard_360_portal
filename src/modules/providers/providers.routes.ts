import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./providers.controller";

const router = Router();

// Public (Explore/Home)
/**
 * @openapi
 * /providers/search:
 *   get:
 *     tags:
 *       - Providers
 *     summary: Search public providers
 *     security: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Matching providers
 */
router.get("/search", c.search);
/**
 * @openapi
 * /providers/nearby:
 *   get:
 *     tags:
 *       - Providers
 *     summary: Find nearby providers by coordinates
 *     security: []
 *     parameters:
 *       - in: query
 *         name: lat
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: lng
 *         required: true
 *         schema:
 *           type: number
 *       - in: query
 *         name: radiusKm
 *         schema:
 *           type: number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Nearby providers
 */
router.get("/nearby", c.nearby);
/**
 * @openapi
 * /providers/{id}:
 *   get:
 *     tags:
 *       - Providers
 *     summary: Get a public provider by id
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Provider details
 *       404:
 *         description: Provider not found
 */
router.get("/:id", c.getPublic);

// Auth (owner/admin)
router.post("/", requireAuth, c.create);
router.patch("/:id", requireAuth, c.update);
router.post("/:id/publish", requireAuth, c.publish);
router.post("/:id/unpublish", requireAuth, c.unpublish);

export default router;
