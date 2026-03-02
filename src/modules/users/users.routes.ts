import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./users.controller";

const router = Router();

router.get("/me", requireAuth, c.me);

router.get("/search", requireAuth, c.search);

export default router;
