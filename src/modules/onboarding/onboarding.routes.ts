import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./onboarding.controller";
import * as v from "./onboarding.validators";

const router = Router();

router.get("/parent/me", requireAuth, requireRole("parent"), c.parentMe);

router.patch(
  "/parent/about",
  requireAuth,
  requireRole("parent"),
  validate(v.aboutSchema),
  c.parentAbout,
);

router.patch(
  "/parent/interests",
  requireAuth,
  requireRole("parent"),
  validate(v.parentInterestsSchema),
  c.parentInterests,
);

router.post(
  "/parent/link-athlete/request",
  requireAuth,
  requireRole("parent"),
  validate(v.parentRequestLinkAthleteSchema),
  c.parentRequestLinkAthlete,
);

router.post(
  "/parent/document",
  requireAuth,
  requireRole("parent"),
  validate(v.documentSchema),
  c.parentUploadDocument,
);

router.post(
  "/parent/invite-athlete",
  requireAuth,
  requireRole("parent"),
  validate(v.inviteAthleteSchema),
  c.inviteAthlete,
);

router.get("/athlete/me", requireAuth, requireRole("athlete"), c.athleteMe);

router.patch(
  "/athlete/about",
  requireAuth,
  requireRole("athlete"),
  validate(v.aboutSchema),
  c.athleteAbout,
);

router.patch(
  "/athlete/dob",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteDobSchema),
  c.athleteDob,
);

router.patch(
  "/athlete/sport",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteSportSchema),
  c.athleteSport,
);

router.patch(
  "/athlete/privacy",
  requireAuth,
  requireRole("athlete"),
  validate(v.athletePrivacySchema),
  c.athletePrivacy,
);

router.post(
  "/athlete/document",
  requireAuth,
  requireRole("athlete"),
  validate(v.documentSchema),
  c.athleteUploadDocument,
);

router.post(
  "/athlete/accept-parent",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteAcceptParentSchema),
  c.athleteAcceptParent,
);

export default router;
