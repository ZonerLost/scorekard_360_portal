import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware";
import { requireAuth } from "../../middlewares/auth.middleware";
import {
  registerSchema,
  verifyEmailSchema,
  resendEmailCodeSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "../../shared/validators/auth.validators";
import * as c from "./auth.controller";

const router = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Register a new user account
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/RegisterRequest"
 *     responses:
 *       200:
 *         description: Registration completed
 *       409:
 *         description: Email already in use
 */
router.post("/register", validate(registerSchema), c.register);

/**
 * @openapi
 * /auth/verify-email:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Verify email using OTP code
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/VerifyEmailRequest"
 *     responses:
 *       200:
 *         description: Email verified
 *       400:
 *         description: Invalid or expired code
 */
router.post("/verify-email", validate(verifyEmailSchema), c.verifyEmail);
router.post(
  "/resend-email-code",
  validate(resendEmailCodeSchema),
  c.resendEmailCode,
);
/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Authenticate and issue access/refresh tokens
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/LoginRequest"
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */
router.post("/login", validate(loginSchema), c.login);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags:
 *       - Auth
 *     summary: Exchange a refresh token for new tokens
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: "#/components/schemas/RefreshRequest"
 *     responses:
 *       200:
 *         description: Tokens refreshed
 *       401:
 *         description: Refresh token invalid
 */
router.post("/refresh", validate(refreshSchema), c.refresh);
router.post("/logout", requireAuth, c.logout);

router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  c.forgotPassword,
);
router.post("/reset-password", validate(resetPasswordSchema), c.resetPassword);

export default router;
