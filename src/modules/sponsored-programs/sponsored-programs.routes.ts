import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./sponsored-programs.controller";
import * as v from "./sponsored-programs.validators";

const router = Router();

router.use(requireAuth, requireRole("vendor"));

router.get("/", validate(v.listSponsoredProgramsQuerySchema), c.list);
router.get("/catalog", validate(v.sponsoredProgramsCatalogQuerySchema), c.catalog);
router.post("/", validate(v.createSponsoredProgramsSchema), c.create);
router.get("/:id", validate(v.sponsoredProgramIdParamsSchema), c.getOne);

export default router;
