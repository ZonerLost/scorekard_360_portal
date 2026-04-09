import { Router } from "express";
import emailDebugRoutes from "./_debug/email.debug.routes";

import { env } from "../config/env";
import { authRoutes } from "../modules/auth";
import { onboardingRoutes } from "../modules/onboarding";
import { usersRoutes } from "../modules/users";
import { profilesRoutes } from "../modules/profiles";
import { adminRoutes } from "../modules/admin";
import { uploadsRoutes } from "../modules/uploads";
import { programsRoutes } from "../modules/programs";
import { providersRoutes } from "../modules/providers";
import { reviewsRoutes } from "../modules/reviews";
import { watchlistRoutes } from "../modules/watchlist";
import { notificationsRoutes } from "../modules/notifications";
import { campaignsRoutes } from "../modules/campaigns";
import { sponsoredProgramsRoutes } from "../modules/sponsored-programs";
import { couponsRoutes } from "../modules/coupons";

const router = Router();

if (env.NODE_ENV === "development") {
  router.use("/_debug", emailDebugRoutes);
}

router.use("/auth", authRoutes);
router.use("/onboarding", onboardingRoutes);
router.use("/profiles", profilesRoutes);
router.use("/users", usersRoutes);
router.use("/admin", adminRoutes);
router.use("/uploads", uploadsRoutes);
router.use("/programs", programsRoutes);
router.use("/providers", providersRoutes);
router.use("/reviews", reviewsRoutes);
router.use("/watchlist", watchlistRoutes);
router.use("/notifications", notificationsRoutes);
router.use("/campaigns", campaignsRoutes);
router.use("/sponsored-programs", sponsoredProgramsRoutes);
router.use("/coupons", couponsRoutes);

export default router;
