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
router.post("/", requireAuth, validate(v.createReviewSchema), c.create);
router.patch("/:id", requireAuth, validate(v.updateReviewSchema), c.update);
router.delete("/:id", requireAuth, validate(v.reviewIdParamsSchema), c.remove);

// Coach response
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
