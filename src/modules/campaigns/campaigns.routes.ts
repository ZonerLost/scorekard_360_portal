import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./campaigns.controller";
import * as v from "./campaigns.validators";

const router = Router();

router.post("/:id/click", validate(v.campaignIdParamsSchema), c.trackClick);

router.use(requireAuth, requireRole("vendor"));

router.get("/", validate(v.listCampaignsQuerySchema), c.list);
router.post("/", validate(v.createCampaignSchema), c.create);
router.get("/:id", validate(v.campaignIdParamsSchema), c.getOne);
router.patch("/:id", validate(v.updateCampaignSchema), c.update);
router.delete("/:id", validate(v.campaignIdParamsSchema), c.remove);

export default router;
