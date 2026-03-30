import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./programs.controller";

const router = Router();

router.get("/compare", c.compare); // /programs/compare?ids=a,b,c&lat=&lng=

router.get("/compare/list", c.compare); // legacy support

router.get("/search", c.search);

router.get("/nearby", c.nearby);

router.get("/my", requireAuth, c.listMy); // owner's programs (must be before /:id)

router.get("/", c.search); // GET /programs — alias for /programs/search

router.get("/:id", c.getPublic);

router.post("/", requireAuth, c.create);

router.patch("/:id", requireAuth, c.update);

router.post("/:id/publish", requireAuth, c.publish);

router.post("/:id/unpublish", requireAuth, c.unpublish);

router.post("/:id/follow", requireAuth, c.follow);

router.post("/:id/unfollow", requireAuth, c.unfollow);

export default router;
