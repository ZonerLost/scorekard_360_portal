import { Router } from "express";
import healthRoutes from "./health.routes";

import authRoutes from "../modules/auth/auth.routes";
import onboardingRoutes from "../modules/onboarding/onboarding.routes";
import usersRoutes from "../modules/users/users.routes";
import adminRoutes from "../modules/admin/admin.routes";
import uploadsRoutes from "../modules/uploads/uploads.routes";


const router = Router();

router.use(healthRoutes);

router.use("/auth", authRoutes);
router.use("/onboarding", onboardingRoutes);
router.use("/users", usersRoutes);
router.use("/admin", adminRoutes);
router.use("/uploads", uploadsRoutes);

export default router;
