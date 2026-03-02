import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./watchlist.controller";

const router = Router();

router.post("/toggle", requireAuth, c.toggle);

router.get("/compare", c.compare);

router.get("/following", requireAuth, c.listFollowing);

router.get("/", requireAuth, c.list);

router.post("/:programId/follow", requireAuth, c.followProgram);

router.delete("/:programId/follow", requireAuth, c.unfollowProgram);

router.post("/:programId", requireAuth, c.bookmarkProgram);

router.delete("/:programId", requireAuth, c.unbookmarkProgram);

export default router;
