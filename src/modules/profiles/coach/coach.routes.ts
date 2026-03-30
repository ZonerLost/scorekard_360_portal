import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import * as c from "./coach.controller";

const router = Router();

// GET /profiles/coach/me
router.get("/me", requireAuth, requireRole("coach"), c.coachMe);

// PATCH /profiles/coach/about — update name, bio, photo, gender, location
router.patch("/about", requireAuth, requireRole("coach"), c.updateAbout);

// PATCH /profiles/coach/sports — update sports, certifications, specializations
router.patch("/sports", requireAuth, requireRole("coach"), c.updateSports);

// Alias: PATCH /profiles/coach/me — full profile patch (routes to about)
router.patch("/me", requireAuth, requireRole("coach"), c.updateAbout);

export default router;