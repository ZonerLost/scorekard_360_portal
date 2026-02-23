import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import * as c from "./uploads.controller";

const router = Router();

/**
 * @openapi
 * /uploads/presign:
 *   post:
 *     tags: [Uploads]
 *     summary: Create a presigned URL for direct upload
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
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post("/presign", requireAuth, c.presignUpload);

/**
 * @openapi
 * /uploads/presign-get:
 *   get:
 *     tags: [Uploads]
 *     summary: Create a presigned download URL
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
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.get("/presign-get", requireAuth, c.presignGet);

/**
 * @openapi
 * /uploads:
 *   delete:
 *     tags: [Uploads]
 *     summary: Delete a file object by key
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
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.delete("/", requireAuth, c.deleteFile);

export default router;
