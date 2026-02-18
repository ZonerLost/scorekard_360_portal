import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import * as c from "./admin.controller";

const router = Router();

// bootstrap admin (no auth yet)
router.post("/bootstrap", c.bootstrap);

// admin protected
router.get("/users", requireAuth, requireRole("admin"), c.listUsers);
router.patch(
  "/users/:id/suspend",
  requireAuth,
  requireRole("admin"),
  c.suspend,
);
router.patch(
  "/users/:id/unsuspend",
  requireAuth,
  requireRole("admin"),
  c.unsuspend,
);

router.patch(
  "/verify/parent/:id",
  requireAuth,
  requireRole("admin"),
  c.verifyParent,
);
router.patch(
  "/verify/athlete/:id",
  requireAuth,
  requireRole("admin"),
  c.verifyAthlete,
);

export default router;
