import type { Request, Response } from "express";
import { Router } from "express";
import {
  requireAuth,
  getAuthenticatedUser,
} from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import onboardingRoutes from "../onboarding/onboarding.routes";
import { sendSuccess } from "../../shared/utils/apiResponse";

const router = Router();

/**
 * @openapi
 * /profiles/parent/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get parent profile
 *     security:
 *       - bearerAuth: []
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

/**
 * @openapi
 * /profiles/parent/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update parent profile basics
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName]
 *             properties:
 *               fullName:
 *                 type: string
 *               gender:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */

/**
 * @openapi
 * /profiles/parent/interests:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update parent interests
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               interests:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/parent/link-athlete/request:
 *   post:
 *     tags: [Profiles]
 *     summary: Request linking to an athlete profile
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [athleteId]
 *             properties:
 *               athleteId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/parent/document:
 *   post:
 *     tags: [Profiles]
 *     summary: Upload parent verification document
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [documentUrl]
 *             properties:
 *               documentUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/parent/invite-athlete:
 *   post:
 *     tags: [Profiles]
 *     summary: Invite athlete by email
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get athlete profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/about:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update athlete profile basics
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName]
 *             properties:
 *               fullName:
 *                 type: string
 *               gender:
 *                 type: string
 *               cityLocation:
 *                 type: string
 *               photoUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/dob:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update athlete date of birth
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [dob]
 *             properties:
 *               dob:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/sport:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update athlete sport details
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [sport]
 *             properties:
 *               sport:
 *                 type: string
 *               position:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/privacy:
 *   patch:
 *     tags: [Profiles]
 *     summary: Update athlete privacy preferences
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties:
 *               type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/document:
 *   post:
 *     tags: [Profiles]
 *     summary: Upload athlete verification document
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [documentUrl]
 *             properties:
 *               documentUrl:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

/**
 * @openapi
 * /profiles/athlete/accept-parent:
 *   post:
 *     tags: [Profiles]
 *     summary: Accept parent link request
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [parentId]
 *             properties:
 *               parentId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */

// Reuse existing parent/athlete onboarding/profile flows under /profiles.
router.use("/", onboardingRoutes);

function roleMeHandler(expectedRole: "coach" | "organization" | "vendor") {
  return (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    return sendSuccess(
      res,
      {
        id: user.id,
        email: user.email || "",
        role: user.role,
      },
      `${expectedRole} profile fetched`,
    );
  };
}

/**
 * @openapi
 * /profiles/coach/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get coach profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */
router.get("/coach/me", requireAuth, requireRole("coach"), roleMeHandler("coach"));

/**
 * @openapi
 * /profiles/organization/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get organization profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */
router.get(
  "/organization/me",
  requireAuth,
  requireRole("organization"),
  roleMeHandler("organization"),
);

/**
 * @openapi
 * /profiles/org/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get organization profile (legacy alias)
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */
router.get("/org/me", requireAuth, requireRole("organization"), roleMeHandler("organization"));

/**
 * @openapi
 * /profiles/vendor/me:
 *   get:
 *     tags: [Profiles]
 *     summary: Get vendor profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Success
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiSuccess"
 */
router.get("/vendor/me", requireAuth, requireRole("vendor"), roleMeHandler("vendor"));

export default router;
