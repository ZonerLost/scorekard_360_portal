import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./programs.controller";

const router = Router();

// Public / explore
router.get("/compare", c.compare); // /programs/compare?ids=a,b,c&lat=&lng=
router.get("/compare/list", c.compare); // legacy support
/**
 * @openapi
 * /programs/search:
 *   get:
 *     tags:
 *       - Programs
 *     summary: Search public programs
 *     security: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: sport
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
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
 *         description: Matching programs
 */
router.get("/search", c.search);
/**
 * @openapi
 * /programs/nearby:
 *   get:
 *     tags:
 *       - Programs
 *     summary: Find nearby public programs by coordinates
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
 *         description: Nearby programs
 */
router.get("/nearby", c.nearby);
/**
 * @openapi
 * /programs/{id}:
 *   get:
 *     tags:
 *       - Programs
 *     summary: Get a public program by id
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Program details
 *       404:
 *         description: Program not found
 */
router.get("/:id", c.getPublic);

// Auth required
router.post("/", requireAuth, c.create);
router.patch("/:id", requireAuth, c.update);
router.post("/:id/publish", requireAuth, c.publish);
router.post("/:id/unpublish", requireAuth, c.unpublish);

// Follow (Week-4 watchlist module will replace this)
router.post("/:id/follow", requireAuth, c.follow);
router.post("/:id/unfollow", requireAuth, c.unfollow);

export default router;
