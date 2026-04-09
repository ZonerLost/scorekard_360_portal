import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./coupons.controller";
import * as v from "./coupons.validators";

const router = Router();

router.use(requireAuth, requireRole("vendor"));

router.get("/", validate(v.listCouponsQuerySchema), c.list);
router.post("/", validate(v.createCouponSchema), c.create);
router.get("/:id", validate(v.couponIdParamsSchema), c.getOne);
router.patch("/:id", validate(v.updateCouponSchema), c.update);
router.delete("/:id", validate(v.couponIdParamsSchema), c.remove);

export default router;
