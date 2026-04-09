import type { Request, Response } from "express";
import { Router } from "express";
import {
  requireAuth,
  getAuthenticatedUser,
} from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import onboardingRoutes from "../onboarding/onboarding.routes";
import parentRoutes from "./parent/parent.routes";
import athleteRoutes from "./athlete/athlete.routes";
import coachRoutes from "./coach/coach.routes";
import vendorRoutes from "./vendor/vendor.routes";
import * as profileViewController from "./view/profile.view.controller";
import { viewUserProfileSchema } from "./view/profile.view.validators";
import { sendSuccess } from "../../shared/utils/apiResponse";

const router = Router();

// Reuse existing parent/athlete onboarding/profile flows under /profiles.
router.use("/", onboardingRoutes);
router.use("/parent", parentRoutes);
router.use("/athlete", athleteRoutes);

// Coach profile (full implementation)
router.use("/coach", coachRoutes);

// Vendor / Service-provider profile (full implementation)
router.use("/vendor", vendorRoutes);

router.get(
  "/users/:id",
  requireAuth,
  validate(viewUserProfileSchema),
  profileViewController.getUserProfile,
);

function roleMeHandler(expectedRole: "organization") {
  return (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    return sendSuccess(
      res,
      {
        id: user.id,
        email: user.email || "",
        role: user.role,
      },
      `${expectedRole} profile fetched`,
    );
  };
}

router.get(
  "/organization/me",
  requireAuth,
  requireRole("organization"),
  roleMeHandler("organization"),
);

router.get("/org/me", requireAuth, requireRole("organization"), roleMeHandler("organization"));

export default router;
