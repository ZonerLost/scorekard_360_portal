import { Router } from "express";
import { requireAuth } from "../../middlewares/auth.middleware";
import { requireRole } from "../../middlewares/rbac.middleware";
import { validate } from "../../middlewares/validate.middleware";
import * as c from "./onboarding.controller";
import * as v from "./onboarding.validators";

const router = Router();

/**
 * @openapi
 * /onboarding/parent/me:
 *   get:
 *     tags: [Onboarding]
 *     summary: Get parent onboarding profile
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
router.get("/parent/me", requireAuth, requireRole("parent"), c.parentMe);

/**
 * @openapi
 * /onboarding/parent/about:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update parent basic profile details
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
router.patch(
  "/parent/about",
  requireAuth,
  requireRole("parent"),
  validate(v.aboutSchema),
  c.parentAbout,
);

/**
 * @openapi
 * /onboarding/parent/interests:
 *   patch:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.patch(
  "/parent/interests",
  requireAuth,
  requireRole("parent"),
  validate(v.parentInterestsSchema),
  c.parentInterests,
);

/**
 * @openapi
 * /onboarding/parent/link-athlete/request:
 *   post:
 *     tags: [Onboarding]
 *     summary: Send parent-athlete link request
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post(
  "/parent/link-athlete/request",
  requireAuth,
  requireRole("parent"),
  validate(v.parentRequestLinkAthleteSchema),
  c.parentRequestLinkAthlete,
);

/**
 * @openapi
 * /onboarding/parent/document:
 *   post:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post(
  "/parent/document",
  requireAuth,
  requireRole("parent"),
  validate(v.documentSchema),
  c.parentUploadDocument,
);

/**
 * @openapi
 * /onboarding/parent/invite-athlete:
 *   post:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post(
  "/parent/invite-athlete",
  requireAuth,
  requireRole("parent"),
  validate(v.inviteAthleteSchema),
  c.inviteAthlete,
);

/**
 * @openapi
 * /onboarding/athlete/me:
 *   get:
 *     tags: [Onboarding]
 *     summary: Get athlete onboarding profile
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
router.get("/athlete/me", requireAuth, requireRole("athlete"), c.athleteMe);

/**
 * @openapi
 * /onboarding/athlete/about:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete basic profile details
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
router.patch(
  "/athlete/about",
  requireAuth,
  requireRole("athlete"),
  validate(v.aboutSchema),
  c.athleteAbout,
);

/**
 * @openapi
 * /onboarding/athlete/dob:
 *   patch:
 *     tags: [Onboarding]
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
 *                 example: 2010-10-10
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
router.patch(
  "/athlete/dob",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteDobSchema),
  c.athleteDob,
);

/**
 * @openapi
 * /onboarding/athlete/sport:
 *   patch:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.patch(
  "/athlete/sport",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteSportSchema),
  c.athleteSport,
);

/**
 * @openapi
 * /onboarding/athlete/privacy:
 *   patch:
 *     tags: [Onboarding]
 *     summary: Update athlete privacy settings
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               location:
 *                 type: string
 *               positions:
 *                 type: string
 *               achievements:
 *                 type: string
 *               badges:
 *                 type: string
 *               following:
 *                 type: string
 *               reviews:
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
router.patch(
  "/athlete/privacy",
  requireAuth,
  requireRole("athlete"),
  validate(v.athletePrivacySchema),
  c.athletePrivacy,
);

/**
 * @openapi
 * /onboarding/athlete/document:
 *   post:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post(
  "/athlete/document",
  requireAuth,
  requireRole("athlete"),
  validate(v.documentSchema),
  c.athleteUploadDocument,
);

/**
 * @openapi
 * /onboarding/athlete/accept-parent:
 *   post:
 *     tags: [Onboarding]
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
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: "#/components/schemas/ApiError"
 */
router.post(
  "/athlete/accept-parent",
  requireAuth,
  requireRole("athlete"),
  validate(v.athleteAcceptParentSchema),
  c.athleteAcceptParent,
);

export default router;
