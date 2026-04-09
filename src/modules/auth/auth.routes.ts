import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware";
import { requireAuth } from "../../middlewares/auth.middleware";
import {
  registerSchema,
  signupUploadPresignSchema,
  verifyEmailSchema,
  resendEmailCodeSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  acceptInviteSchema,
} from "../../shared/validators/auth.validators";
import * as c from "./auth.controller";

const router = Router();

router.post(
  "/signup-upload/presign",
  validate(signupUploadPresignSchema),
  c.presignSignupUpload,
);

router.post("/register", validate(registerSchema), c.register);

router.post("/verify-email", validate(verifyEmailSchema), c.verifyEmail);

router.post(
  "/resend-email-code",
  validate(resendEmailCodeSchema),
  c.resendEmailCode,
);

router.post("/login", validate(loginSchema), c.login);

router.post("/refresh", validate(refreshSchema), c.refresh);

router.post("/logout", requireAuth, c.logout);

router.post(
  "/forgot-password",
  validate(forgotPasswordSchema),
  c.forgotPassword,
);

router.post("/reset-password", validate(resetPasswordSchema), c.resetPassword);

router.post("/accept-invite", validate(acceptInviteSchema), c.acceptInvite);

export default router;
