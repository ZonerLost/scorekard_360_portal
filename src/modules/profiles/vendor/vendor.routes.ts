import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import { validate } from "../../../middlewares/validate.middleware";
import * as c from "./vendor.controller";
import * as v from "./vendor.validators";

const router = Router();

// GET /profiles/vendor/me
router.get("/me", requireAuth, requireRole("vendor"), c.vendorMe);

// PATCH /profiles/vendor/about — update businessName, bio, photo, location
router.patch(
  "/about",
  requireAuth,
  requireRole("vendor"),
  validate(v.vendorAboutSchema),
  c.updateAbout,
);

router.post(
  "/document",
  requireAuth,
  requireRole("vendor"),
  validate(v.vendorDocumentSchema),
  c.submitDocuments,
);

// Alias: PATCH /profiles/vendor/me — full profile patch (routes to about)
router.patch(
  "/me",
  requireAuth,
  requireRole("vendor"),
  validate(v.vendorAboutSchema),
  c.updateAbout,
);

export default router;
