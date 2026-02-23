import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./watchlist.controller";

const router = Router();

// Legacy toggle endpoint kept for backward compatibility.
/**
 * @openapi
 * /watchlist/toggle:
 *   post:
 *     tags:
 *       - Watchlist
 *     summary: Toggle watchlist state for a program
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/WatchlistToggleRequest"
 *     responses:
 *       200:
 *         description: Watchlist state updated
 *       401:
 *         description: Unauthorized
 */
router.post("/toggle", requireAuth, c.toggle);

// Lists and compare
/**
 * @openapi
 * /watchlist/compare:
 *   get:
 *     tags:
 *       - Watchlist
 *     summary: Compare programs by comma-separated ids
 *     security: []
 *     parameters:
 *       - in: query
 *         name: ids
 *         required: true
 *         schema:
 *           type: string
 *           example: id1,id2,id3
 *     responses:
 *       200:
 *         description: Program comparison payload
 */
router.get("/compare", c.compare);
router.get("/following", requireAuth, c.listFollowing);
/**
 * @openapi
 * /watchlist:
 *   get:
 *     tags:
 *       - Watchlist
 *     summary: List current user's watchlist
 *     security:
 *       - bearerAuth: []
 *     parameters:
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
 *         description: Watchlist entries
 *       401:
 *         description: Unauthorized
 */
router.get("/", requireAuth, c.list);

// Follow endpoints
router.post("/:programId/follow", requireAuth, c.followProgram);
router.delete("/:programId/follow", requireAuth, c.unfollowProgram);

// Bookmark endpoints
router.post("/:programId", requireAuth, c.bookmarkProgram);
router.delete("/:programId", requireAuth, c.unbookmarkProgram);

export default router;
