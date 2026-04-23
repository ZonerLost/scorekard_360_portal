import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import { validate } from "../../../middlewares/validate.middleware";
import * as c from "./athlete.controller";
import * as v from "./athlete.validators";

const router = Router();

router.get("/me", requireAuth, requireRole("athlete"), c.me);
router.patch(
  "/me",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteUpdateProfileSchema),
  c.updateMe,
);

router.get(
  "/linked-parent",
  requireAuth,
  requireRole("athlete"),
  c.linkedParent,
);
router.post(
  "/linked-parent/reject",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteRejectParentSchema),
  c.rejectParent,
);
router.delete(
  "/linked-parent",
  requireAuth,
  requireRole("athlete"),
  c.removeParent,
);

router.post(
  "/link-parent/request",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteLinkParentRequestSchema),
  c.requestLinkParent,
);

router.get("/following", requireAuth, requireRole("athlete"), c.following);
router.post(
  "/following/:programId",
  requireAuth,
  requireRole("athlete"),
  c.follow,
);
router.delete(
  "/following/:programId",
  requireAuth,
  requireRole("athlete"),
  c.unfollow,
);

export default router;
