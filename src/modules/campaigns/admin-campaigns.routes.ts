import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./admin-campaigns.controller";
import * as v from "./admin-campaigns.validators";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/", validate(v.adminListCampaignsQuerySchema), c.list);
router.get("/:id", validate(v.adminCampaignIdParamsSchema), c.getOne);
router.patch(
  "/:id/approve",
  validate(v.adminCampaignReviewActionSchema),
  c.approve,
);
router.patch(
  "/:id/reject",
  validate(v.adminCampaignReviewActionSchema),
  c.reject,
);

export default router;
