import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./sponsors.controller";
import * as v from "./sponsors.validators";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/", validate(v.listSponsorsQuerySchema), c.list);
router.post("/", validate(v.createSponsorSchema), c.create);
router.get("/:id", validate(v.sponsorIdParamsSchema), c.getOne);
router.patch("/:id", validate(v.updateSponsorSchema), c.update);
router.patch("/:id/approve", validate(v.sponsorReviewActionSchema), c.approve);
router.patch("/:id/reject", validate(v.sponsorReviewActionSchema), c.reject);
router.delete("/:id", validate(v.sponsorIdParamsSchema), c.remove);

export default router;
