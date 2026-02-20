import type { Request, Response } from "express";
import { Router } from "express";
import { requireAuth, getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import onboardingRoutes from "../onboarding/onboarding.routes";
import { sendSuccess } from "../../shared/utils/apiResponse";

const router = Router();

// Reuse existing parent/athlete onboarding/profile flows under /profiles.
router.use("/", onboardingRoutes);

function roleMeHandler(expectedRole: "coach" | "organization" | "vendor") {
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

router.get("/coach/me", requireAuth, requireRole("coach"), roleMeHandler("coach"));
router.get(
  "/organization/me",
  requireAuth,
  requireRole("organization"),
  roleMeHandler("organization"),
);
router.get("/org/me", requireAuth, requireRole("organization"), roleMeHandler("organization"));
router.get("/vendor/me", requireAuth, requireRole("vendor"), roleMeHandler("vendor"));

export default router;
