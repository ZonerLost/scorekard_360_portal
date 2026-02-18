import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./onboarding.controller";

const router = Router();

const parentAboutSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1),
    gender: z.string().trim().min(1).optional(),
    cityLocation: z.string().trim().min(1).optional(),
    photoUrl: z.string().trim().min(1).optional(),
  }),
});

const athleteAboutSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(1),
    gender: z.string().trim().min(1).optional(),
    cityLocation: z.string().trim().min(1).optional(),
    photoUrl: z.string().trim().min(1).optional(),
  }),
});

const documentSchema = z.object({
  body: z.object({
    documentUrl: z.string().trim().min(1),
  }),
});

const parentInterestsSchema = z.object({
  body: z.object({
    interests: z.array(z.string().trim().min(1)).optional(),
  }),
});

const parentRequestLinkAthleteSchema = z.object({
  body: z.object({
    athleteId: z.string().trim().min(1),
  }),
});

const athleteAcceptParentSchema = z.object({
  body: z.object({
    parentId: z.string().trim().min(1),
  }),
});

const athleteDobSchema = z.object({
  body: z.object({
    dob: z.string().trim().min(1),
  }),
});

const athleteSportSchema = z.object({
  body: z.object({
    sport: z.string().trim().min(1),
    position: z.string().trim().min(1).optional(),
  }),
});

const athletePrivacySchema = z.object({
  body: z.object({
    location: z.enum(["public", "private", "invite_only"]).optional(),
    positions: z.enum(["public", "private", "invite_only"]).optional(),
    achievements: z.enum(["public", "private", "invite_only"]).optional(),
    badges: z.enum(["public", "private", "invite_only"]).optional(),
    following: z.enum(["public", "private", "invite_only"]).optional(),
    reviews: z.enum(["public", "private", "invite_only"]).optional(),
  }),
});

const inviteAthleteSchema = z.object({
  body: z.object({
    email: z.string().email(),
  }),
});

/**
 * Parent onboarding: 1/4 about, 2/4 interests, 3/4 link athlete, 4/4 upload document
 */
router.get("/parent/me", requireAuth, requireRole("parent"), c.parentMe);
router.patch(
  "/parent/about",
  requireAuth,
  requireRole("parent"),
  validate(parentAboutSchema),
  c.parentAbout,
);
router.patch(
  "/parent/interests",
  requireAuth,
  requireRole("parent"),
  validate(parentInterestsSchema),
  c.parentInterests,
);
router.post(
  "/parent/link-athlete/request",
  requireAuth,
  requireRole("parent"),
  validate(parentRequestLinkAthleteSchema),
  c.parentRequestLinkAthlete,
);
router.post(
  "/parent/document",
  requireAuth,
  requireRole("parent"),
  validate(documentSchema),
  c.parentUploadDocument,
);

// Invite athlete (under-13 flow UI)
router.post(
  "/parent/invite-athlete",
  requireAuth,
  requireRole("parent"),
  validate(inviteAthleteSchema),
  c.inviteAthlete,
);

/**
 * Athlete onboarding: 1/5 about, 2/5 dob(13+), 3/5 sport+position, 4/5 privacy, 5/5 document
 */
router.get("/athlete/me", requireAuth, requireRole("athlete"), c.athleteMe);
router.patch(
  "/athlete/about",
  requireAuth,
  requireRole("athlete"),
  validate(athleteAboutSchema),
  c.athleteAbout,
);
router.patch(
  "/athlete/dob",
  requireAuth,
  requireRole("athlete"),
  validate(athleteDobSchema),
  c.athleteDob,
);
router.patch(
  "/athlete/sport",
  requireAuth,
  requireRole("athlete"),
  validate(athleteSportSchema),
  c.athleteSport,
);
router.patch(
  "/athlete/privacy",
  requireAuth,
  requireRole("athlete"),
  validate(athletePrivacySchema),
  c.athletePrivacy,
);
router.post(
  "/athlete/document",
  requireAuth,
  requireRole("athlete"),
  validate(documentSchema),
  c.athleteUploadDocument,
);

// Athlete accept parent request (Linked parent screen)
router.post(
  "/athlete/accept-parent",
  requireAuth,
  requireRole("athlete"),
  validate(athleteAcceptParentSchema),
  c.athleteAcceptParent,
);

export default router;
