import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./uploads.controller";

const router = Router();

router.post("/presign", requireAuth, c.presignUpload);

router.get("/presign-get", requireAuth, c.presignGet);

router.delete("/", requireAuth, c.deleteFile);

export default router;
