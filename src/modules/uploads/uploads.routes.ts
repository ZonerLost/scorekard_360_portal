import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./uploads.controller";

const router = Router();

/**
 * Mobile flow (recommended):
 * 1) POST /uploads/presign -> get uploadUrl + key
 * 2) PUT uploadUrl with file bytes (Content-Type must match)
 * 3) Save returned key in your profile/doc/review/etc via your other endpoints
 */
router.post("/presign", requireAuth, c.presignUpload);

/**
 * For private bucket viewing/downloading:
 * GET /uploads/presign-get?key=...
 */
router.get("/presign-get", requireAuth, c.presignGet);

/**
 * Delete any object (you should only call it after removing refs in DB)
 * DELETE /uploads?key=...
 */
router.delete("/", requireAuth, c.deleteFile);

export default router;
