import { Router } from "express";
import { requireAuth } from "../../../middlewares/auth.middleware";
import { requireRole } from "../../../middlewares/rbac.middleware";
import { validate } from "../../../middlewares/validate.middleware";
import * as c from "./organization.controller";
import * as v from "./organization.validators";

const router = Router();

// GET /profiles/organization/me
router.get("/me", requireAuth, requireRole("organization"), c.organizationMe);

// PATCH /profiles/organization/about
router.patch(
  "/about",
  requireAuth,
  requireRole("organization"),
  validate(v.organizationAboutSchema),
  c.updateAbout,
);

// Alias: PATCH /profiles/organization/me
router.patch(
  "/me",
  requireAuth,
  requireRole("organization"),
  validate(v.organizationAboutSchema),
  c.updateAbout,
);

export default router;
