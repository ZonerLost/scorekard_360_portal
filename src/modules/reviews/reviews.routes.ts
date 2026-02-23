import { Router } from "express";
import {
  attachUserIfPresent,
  requireAuth,
} from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./reviews.controller";
import * as v from "./reviews.validators";

const router = Router();

// Admin queue + actions
router.get(
  "/admin/queue",
  requireAuth,
  requireRole("admin"),
  validate(v.reviewQueueQuerySchema),
  c.adminQueue,
);
router.patch(
  "/admin/:id/approve",
  requireAuth,
  requireRole("admin"),
  validate(v.moderationReasonSchema),
  c.adminApprove,
);
router.patch(
  "/admin/:id/reject",
  requireAuth,
  requireRole("admin"),
  validate(v.moderationReasonSchema),
  c.adminReject,
);
router.patch(
  "/admin/:id/flag",
  requireAuth,
  requireRole("admin"),
  validate(v.moderationReasonSchema),
  c.adminFlag,
);

// Public listing
/**
 * @openapi
 * /reviews/program/{programId}:
 *   get:
 *     tags:
 *       - Reviews
 *     summary: List reviews for a program
 *     security: []
 *     parameters:
 *       - in: path
 *         name: programId
 *         required: true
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
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [topRated, newest, mostHelpful]
 *     responses:
 *       200:
 *         description: Program reviews
 */
router.get(
  "/program/:programId",
  attachUserIfPresent,
  validate(v.programReviewsQuerySchema),
  c.listProgram,
);

// Legacy provider listing path (kept for backward compatibility)
router.get(
  "/provider/:providerId",
  attachUserIfPresent,
  validate(v.providerReviewsQuerySchema),
  c.listProvider,
);

// Review lifecycle
/**
 * @openapi
 * /reviews:
 *   post:
 *     tags:
 *       - Reviews
 *     summary: Create a review
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/ReviewCreateRequest"
 *     responses:
 *       200:
 *         description: Review created
 *       401:
 *         description: Unauthorized
 */
router.post("/", requireAuth, validate(v.createReviewSchema), c.create);
router.patch("/:id", requireAuth, validate(v.updateReviewSchema), c.update);
router.delete("/:id", requireAuth, validate(v.reviewIdParamsSchema), c.remove);

// Coach response
/**
 * @openapi
 * /reviews/{id}/coach-response:
 *   post:
 *     tags:
 *       - Reviews
 *     summary: Add coach response to an existing review
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/CoachResponseRequest"
 *     responses:
 *       200:
 *         description: Coach response saved
 *       401:
 *         description: Unauthorized
 */
router.post(
  "/:id/coach-response",
  requireAuth,
  validate(v.coachResponseSchema),
  c.coachRespond,
);
router.patch(
  "/:id/coach-response",
  requireAuth,
  validate(v.coachResponseSchema),
  c.updateCoachResponse,
);

// Legacy moderation endpoint (kept for existing clients)
router.post(
  "/:id/moderate",
  requireAuth,
  requireRole("admin"),
  validate(v.legacyModerateSchema),
  c.adminSetStatusLegacy,
);

export default router;
