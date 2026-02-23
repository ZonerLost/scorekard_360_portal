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
/**
 * @openapi
 * /uploads/presign:
 *   post:
 *     tags:
 *       - Uploads
 *     summary: Create a presigned URL for S3 upload
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/PresignUploadRequest"
 *     responses:
 *       200:
 *         description: Presigned upload URL created
 *       401:
 *         description: Unauthorized
 */
router.post("/presign", requireAuth, c.presignUpload);

/**
 * For private bucket viewing/downloading:
 * GET /uploads/presign-get?key=...
 */
/**
 * @openapi
 * /uploads/presign-get:
 *   get:
 *     tags:
 *       - Uploads
 *     summary: Create a presigned URL for S3 object download
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: key
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Presigned download URL created
 *       401:
 *         description: Unauthorized
 */
router.get("/presign-get", requireAuth, c.presignGet);

/**
 * Delete any object (you should only call it after removing refs in DB)
 * DELETE /uploads?key=...
 */
/**
 * @openapi
 * /uploads:
 *   delete:
 *     tags:
 *       - Uploads
 *     summary: Delete a file from storage
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: key
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File deleted
 *       401:
 *         description: Unauthorized
 */
router.delete("/", requireAuth, c.deleteFile);

export default router;
