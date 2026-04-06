import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import * as c from "./admin.controller";
import sponsorsAdminRoutes from "../sponsors/sponsors.routes";

const router = Router();

router.post("/bootstrap", c.bootstrap);

router.use("/sponsors", sponsorsAdminRoutes);

router.get("/users", requireAuth, requireRole("admin"), c.listUsers);
router.get("/users/:id", requireAuth, requireRole("admin"), c.getUser);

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
  "/users/:id/role",
  requireAuth,
  requireRole("admin"),
  c.changeRole,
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

router.get(
  "/reviews/moderation-queue",
  requireAuth,
  requireRole("admin"),
  c.moderationQueue,
);

router.patch(
  "/reviews/:id/approve",
  requireAuth,
  requireRole("admin"),
  c.approveReview,
);

router.patch(
  "/reviews/:id/reject",
  requireAuth,
  requireRole("admin"),
  c.rejectReview,
);

router.patch(
  "/reviews/:id/flag",
  requireAuth,
  requireRole("admin"),
  c.flagReview,
);

export default router;
