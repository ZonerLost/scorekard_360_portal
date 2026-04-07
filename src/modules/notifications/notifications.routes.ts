import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./notifications.controller";

const router = Router();

// specific routes before parameterized ones
router.get("/unread-count", requireAuth, c.unreadCount);
router.patch("/read-all", requireAuth, c.readAll);

router.get("/", requireAuth, c.list);
router.get("/:id", requireAuth, c.getOne);
router.patch("/:id/read", requireAuth, c.readOne);
router.delete("/:id", requireAuth, c.removeOne);
router.delete("/", requireAuth, c.clearAll);

export default router;
