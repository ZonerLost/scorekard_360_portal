import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import * as c from "./vendor.controller";

const router = Router();

// GET /profiles/vendor/me
router.get("/me", requireAuth, requireRole("vendor"), c.vendorMe);

// PATCH /profiles/vendor/about — update businessName, bio, photo, location
router.patch("/about", requireAuth, requireRole("vendor"), c.updateAbout);

// Alias: PATCH /profiles/vendor/me — full profile patch (routes to about)
router.patch("/me", requireAuth, requireRole("vendor"), c.updateAbout);

export default router;
