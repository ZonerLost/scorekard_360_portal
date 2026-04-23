import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import { validate } from "../../../middlewares/validate.middleware";
import * as c from "./parent.controller";
import * as v from "./parent.validators";

const router = Router();

router.get("/me", requireAuth, requireRole("parent"), c.me);
router.patch(
  "/me",
  requireAuth,
  requireRole("parent"),
  validate(v.parentUpdateProfileSchema),
  c.updateMe,
);

router.get(
  "/linked-athletes",
  requireAuth,
  requireRole("parent"),
  c.linkedAthletes,
);
router.delete(
  "/linked-athletes/:athleteId",
  requireAuth,
  requireRole("parent"),
  c.removeAthlete,
);

router.get(
  "/athletes/search",
  requireAuth,
  requireRole("parent"),
  validate(v.parentSearchAthletesSchema),
  c.searchAthletes,
);

// Athlete-originated link requests
router.get(
  "/link-requests",
  requireAuth,
  requireRole("parent"),
  c.listLinkRequests,
);
router.post(
  "/link-requests/:athleteId/accept",
  requireAuth,
  requireRole("parent"),
  c.acceptLinkRequest,
);
router.post(
  "/link-requests/:athleteId/reject",
  requireAuth,
  requireRole("parent"),
  c.rejectLinkRequest,
);

// Parent actions on linked athlete profile menu
router.patch(
  "/athletes/:athleteId/profile",
  requireAuth,
  requireRole("parent"),
  validate(v.parentUpdateLinkedAthleteProfileSchema),
  c.updateLinkedAthlete,
);
router.patch(
  "/athletes/:athleteId/privacy",
  requireAuth,
  requireRole("parent"),
  validate(v.parentUpdateLinkedAthletePrivacySchema),
  c.updateLinkedAthletePrivacy,
);

router.get("/following", requireAuth, requireRole("parent"), c.following);
router.post(
  "/following/:programId",
  requireAuth,
  requireRole("parent"),
  c.follow,
);
router.delete(
  "/following/:programId",
  requireAuth,
  requireRole("parent"),
  c.unfollow,
);

export default router;
