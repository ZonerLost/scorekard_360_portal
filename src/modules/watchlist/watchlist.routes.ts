import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./watchlist.controller";

const router = Router();

// Legacy toggle endpoint kept for backward compatibility.
router.post("/toggle", requireAuth, c.toggle);

// Lists and compare
router.get("/compare", c.compare);
router.get("/following", requireAuth, c.listFollowing);
router.get("/", requireAuth, c.list);

// Follow endpoints
router.post("/:programId/follow", requireAuth, c.followProgram);
router.delete("/:programId/follow", requireAuth, c.unfollowProgram);

// Bookmark endpoints
router.post("/:programId", requireAuth, c.bookmarkProgram);
router.delete("/:programId", requireAuth, c.unbookmarkProgram);

export default router;
