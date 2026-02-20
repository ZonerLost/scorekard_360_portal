import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./providers.controller";

const router = Router();

// Public (Explore/Home)
router.get("/search", c.search);
router.get("/nearby", c.nearby);
router.get("/:id", c.getPublic);

// Auth (owner/admin)
router.post("/", requireAuth, c.create);
router.patch("/:id", requireAuth, c.update);
router.post("/:id/publish", requireAuth, c.publish);
router.post("/:id/unpublish", requireAuth, c.unpublish);

export default router;
