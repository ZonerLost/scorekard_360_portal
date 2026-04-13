import { Router } from "express";
import {
  requireAuth,
} from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import onboardingRoutes from "../onboarding/onboarding.routes";
import parentRoutes from "./parent/parent.routes";
import athleteRoutes from "./athlete/athlete.routes";
import coachRoutes from "./coach/coach.routes";
import vendorRoutes from "./vendor/vendor.routes";
import organizationRoutes from "./organization/organization.routes";
import * as profileViewController from "./view/profile.view.controller";
import { viewUserProfileSchema } from "./view/profile.view.validators";
import * as orgController from "./organization/organization.controller";

const router = Router();

// Reuse existing parent/athlete onboarding/profile flows under /profiles.
router.use("/", onboardingRoutes);
router.use("/parent", parentRoutes);
router.use("/athlete", athleteRoutes);

// Coach profile (full implementation)
router.use("/coach", coachRoutes);

// Vendor / Service-provider profile (full implementation)
router.use("/vendor", vendorRoutes);

// Organization profile (full implementation)
router.use("/organization", organizationRoutes);

// Legacy alias: /profiles/org/me → organization profile
router.get("/org/me", requireAuth, requireRole("organization"), orgController.organizationMe);

router.get(
  "/users/:id",
  requireAuth,
  validate(viewUserProfileSchema),
  profileViewController.getUserProfile,
);

export default router;
