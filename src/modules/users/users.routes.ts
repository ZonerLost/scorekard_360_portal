import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./users.controller";
import * as v from "./users.validators";

const router = Router();

router.get("/me", requireAuth, c.me);
router.patch("/me", requireAuth, validate(v.updateMeSchema), c.updateMe);
router.patch(
  "/me/password",
  requireAuth,
  validate(v.changeMyPasswordSchema),
  c.changeMyPassword,
);

router.get("/search", requireAuth, c.search);

export default router;
