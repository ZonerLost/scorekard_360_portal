import { Router } from "express";
import { attachUserIfPresent, requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import * as c from "./programs.controller";

const router = Router();

router.get("/compare", c.compare); // /programs/compare?ids=a,b,c&lat=&lng=

router.get("/compare/list", c.compare); // legacy support

router.get("/search", c.search);

router.get("/nearby", c.nearby);

router.get("/my", requireAuth, c.listMy); // owner's programs (must be before /:id)

router.get("/following", requireAuth, c.listFollowing); // user's followed programs (must be before /:id)

router.get("/", c.search); // GET /programs — alias for /programs/search

// Coach-scoped routes — static paths must come before /:id
router.get("/coach/my-programs", requireAuth, requireRole("coach"), c.listMyCoachPrograms);
router.get("/coaches/invites/me", requireAuth, c.listMyCoachInvites);
router.post("/coaches/invites/:inviteId/accept", requireAuth, c.acceptCoachInvite);
router.post("/coaches/invites/:inviteId/decline", requireAuth, c.declineCoachInvite);

router.get("/:id", attachUserIfPresent, c.getPublic);

router.post("/", requireAuth, c.create);

router.patch("/:id", requireAuth, c.update);

router.post("/:id/publish", requireAuth, c.publish);

router.post("/:id/unpublish", requireAuth, c.unpublish);

router.post("/:id/view", c.recordView);

router.post("/:id/follow", requireAuth, c.follow);

router.post("/:id/unfollow", requireAuth, c.unfollow);

// Program-specific coach routes (owner actions)
router.post("/:id/coaches/invite", requireAuth, c.inviteCoach);
router.get("/:id/coaches/invites", requireAuth, c.listProgramInvites);
router.get("/:id/coaches", requireAuth, c.listActiveProgramCoaches);

export default router;
