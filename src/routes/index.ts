import { Router } from "express";
import healthRoutes from "./health.routes";
import emailDebugRoutes from "./_debug/email.debug.routes";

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

const router = Router();

router.use(healthRoutes);

if (process.env.NODE_ENV === "development") {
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

export default router;
