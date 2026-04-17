import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import * as c from "./admin.controller";
import sponsorsAdminRoutes from "../sponsors/sponsors.routes";
import contentAdminRoutes from "../content/content.routes";
import { adminCampaignsRoutes } from "../campaigns";

const router = Router();

router.post("/bootstrap", c.bootstrap);

router.use("/sponsors", sponsorsAdminRoutes);
router.use("/content", contentAdminRoutes);
router.use("/campaigns", adminCampaignsRoutes);

router.get("/dashboard", requireAuth, requireRole("admin"), c.getDashboard);
router.get("/users", requireAuth, requireRole("admin"), c.listUsers);
router.get("/users/:id", requireAuth, requireRole("admin"), c.getUser);
router.get(
  "/documents-verify",
  requireAuth,
  requireRole("admin"),
  c.listDocumentsVerify,
);
router.get(
  "/documents-verify/:id",
  requireAuth,
  requireRole("admin"),
  c.getDocumentVerify,
);
router.patch(
  "/documents-verify/:id",
  requireAuth,
  requireRole("admin"),
  c.updateDocumentVerify,
);
router.get(
  "/sports-categories/sports",
  requireAuth,
  requireRole("admin"),
  c.listSportsCategories,
);
router.post(
  "/sports-categories/sports",
  requireAuth,
  requireRole("admin"),
  c.createSportCategory,
);
router.patch(
  "/sports-categories/sports/:id",
  requireAuth,
  requireRole("admin"),
  c.updateSportCategory,
);
router.delete(
  "/sports-categories/sports/:id",
  requireAuth,
  requireRole("admin"),
  c.deleteSportCategory,
);
router.get(
  "/sports-categories/age-groups",
  requireAuth,
  requireRole("admin"),
  c.listAgeGroupsCategories,
);
router.post(
  "/sports-categories/age-groups",
  requireAuth,
  requireRole("admin"),
  c.createAgeGroupCategory,
);
router.patch(
  "/sports-categories/age-groups/:id",
  requireAuth,
  requireRole("admin"),
  c.updateAgeGroupCategory,
);
router.delete(
  "/sports-categories/age-groups/:id",
  requireAuth,
  requireRole("admin"),
  c.deleteAgeGroupCategory,
);
router.get(
  "/program-owners",
  requireAuth,
  requireRole("admin"),
  c.listProgramOwners,
);
router.get("/coaches", requireAuth, requireRole("admin"), c.listCoaches);
router.get(
  "/service-providers",
  requireAuth,
  requireRole("admin"),
  c.listServiceProviders,
);
router.get(
  "/service-providers/:id",
  requireAuth,
  requireRole("admin"),
  c.getServiceProvider,
);
router.get(
  "/program-owners/:id",
  requireAuth,
  requireRole("admin"),
  c.getProgramOwner,
);
router.get("/coaches/:id", requireAuth, requireRole("admin"), c.getCoach);
router.get("/programs/:id", requireAuth, requireRole("admin"), c.getProgram);
router.get(
  "/programs/:id/reviews",
  requireAuth,
  requireRole("admin"),
  c.listProgramReviews,
);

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
router.patch(
  "/verify/organization/:id",
  requireAuth,
  requireRole("admin"),
  c.verifyOrganization,
);
router.patch(
  "/verify/coach/:id",
  requireAuth,
  requireRole("admin"),
  c.verifyCoach,
);

router.patch(
  "/verify/vendor/:id",
  requireAuth,
  requireRole("admin"),
  c.verifyVendor,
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
router.post(
  "/reviews/:id/response",
  requireAuth,
  requireRole("admin"),
  c.createReviewResponse,
);
router.patch(
  "/reviews/:id/response",
  requireAuth,
  requireRole("admin"),
  c.updateReviewResponse,
);

export default router;
