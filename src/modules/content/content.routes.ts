import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./content.controller";
import * as v from "./content.validators";

const router = Router();

router.use(requireAuth, requireRole("admin"));

router.get("/blogs", validate(v.listBlogsQuerySchema), c.listBlogs);
router.post("/blogs", validate(v.createBlogSchema), c.createBlog);
router.get("/blogs/:id", validate(v.blogIdParamsSchema), c.getBlog);
router.patch("/blogs/:id", validate(v.updateBlogSchema), c.updateBlog);
router.delete("/blogs/:id", validate(v.blogIdParamsSchema), c.removeBlog);

router.get("/faqs", validate(v.listFaqsQuerySchema), c.listFaqs);
router.post("/faqs", validate(v.createFaqSchema), c.createFaq);
router.get("/faqs/:id", validate(v.faqIdParamsSchema), c.getFaq);
router.patch("/faqs/:id", validate(v.updateFaqSchema), c.updateFaq);
router.delete("/faqs/:id", validate(v.faqIdParamsSchema), c.removeFaq);

router.get("/flagged", validate(v.listFlaggedQuerySchema), c.listFlagged);
router.get("/flagged/:id", validate(v.flaggedIdParamsSchema), c.getFlagged);
router.patch(
  "/flagged/:id/approve",
  validate(v.flaggedActionSchema),
  c.approveFlagged,
);
router.patch(
  "/flagged/:id/escalate",
  validate(v.flaggedActionSchema),
  c.escalateFlagged,
);
router.delete("/flagged/:id", validate(v.flaggedIdParamsSchema), c.removeFlagged);

export default router;
