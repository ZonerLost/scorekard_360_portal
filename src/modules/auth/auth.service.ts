import {
  UserModel,
  ParentUserModel,
  AthleteUserModel,
  CoachUserModel,
  OrganizationUserModel,
  VendorUserModel,
} from "../users/user.model";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { createNotificationForAdmins } from "../notifications/notifications.service";
import { bootstrapVendorRegistration } from "../profiles/vendor/vendor.service";
import { createPresignedSignupUpload } from "../uploads/uploads.service";
import {
  hashPassword,
  comparePassword,
  randomNumericCode,
  sha256,
} from "../../shared/utils/crypto";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../shared/utils/tokens";
import { logger } from "../../config/logger";
import { sendOtpEmail } from "../../shared/services/email/email.service";
import type { Role } from "../../shared/constants/roles";
import type {
  LoginResult,
  RegisterDTO,
  RegisterResult,
  SignupUploadDTO,
  SignupUploadResult,
} from "./auth.types";

function otpExpiry(minutes = 10) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

type OtpStateSnapshot = {
  codeHash: string | null;
  expiresAt: Date | null;
  lastSentAt: Date | null;
  resendCount: number;
};

function captureOtpState(state: any): OtpStateSnapshot {
  return {
    codeHash: state?.codeHash ?? null,
    expiresAt: state?.expiresAt ?? null,
    lastSentAt: state?.lastSentAt ?? null,
    resendCount: state?.resendCount ?? 0,
  };
}

function restoreOtpState(state: any, snapshot: OtpStateSnapshot) {
  state.codeHash = snapshot.codeHash;
  state.expiresAt = snapshot.expiresAt;
  state.lastSentAt = snapshot.lastSentAt;
  state.resendCount = snapshot.resendCount;
}

async function rollbackOtpState(
  userDoc: any,
  field: "emailVerification" | "passwordReset",
  snapshot: OtpStateSnapshot,
) {
  try {
    restoreOtpState((userDoc as any)[field], snapshot);
    await userDoc.save();
  } catch (err) {
    logger.error(
      { err, field },
      "Failed to rollback OTP state after email send failure",
    );
  }
}

function buildRegistrationNotification(role: Role, email: string) {
  if (role === "coach") {
    return {
      type: "coach_application" as const,
      title: "New coach application",
      message: `${email} registered as a coach and is awaiting admin review.`,
    };
  }

  if (role === "organization") {
    return {
      type: "user_registered" as const,
      title: "New program owner registration",
      message: `${email} registered as a new program owner.`,
    };
  }

  if (role === "vendor") {
    return {
      type: "user_registered" as const,
      title: "New vendor registration",
      message: `${email} registered as a new vendor.`,
    };
  }

  return {
    type: "user_registered" as const,
    title: "New user registration",
    message: `${email} registered as a new ${role}.`,
  };
}

export async function register(
  dto: RegisterDTO,
): Promise<RegisterResult> {
  const role = dto.role;
  const email = dto.email;
  const password = dto.password;
  const existing = await UserModel.findOne({ email }).lean();
  if (existing) throw new AppError("Email already in use", 409, "CONFLICT");

  const passwordHash = await hashPassword(password);

  // create discriminator doc
  let userDoc: any;
  if (role === "parent")
    userDoc = await ParentUserModel.create({ email, passwordHash, role });
  else if (role === "athlete")
    userDoc = await AthleteUserModel.create({ email, passwordHash, role });
  else if (role === "coach")
    userDoc = await CoachUserModel.create({ email, passwordHash, role });
  else if (role === "organization")
    userDoc = await OrganizationUserModel.create({ email, passwordHash, role });
  else if (role === "vendor")
    userDoc = await VendorUserModel.create({ email, passwordHash, role });
  else userDoc = await UserModel.create({ email, passwordHash, role });

  const previousOtpState = captureOtpState(userDoc.emailVerification);

  const code = randomNumericCode(6);
  userDoc.emailVerification.codeHash = sha256(code);
  userDoc.emailVerification.expiresAt = otpExpiry(10);
  userDoc.emailVerification.lastSentAt = new Date();
  userDoc.emailVerification.resendCount = 0;
  await userDoc.save();

  let vendorSetupResult:
    | {
        businessName: string;
        verificationStatus: string;
        onboarding: { step: number; completed: boolean };
      }
    | undefined;

  if (dto.role === "vendor") {
    try {
      vendorSetupResult = await bootstrapVendorRegistration(userDoc, dto);
    } catch (err) {
      await UserModel.findByIdAndDelete(userDoc._id).catch(() => null);
      throw err;
    }
  }

  try {
    await sendOtpEmail({ to: email, code, purpose: "verify_email" });
  } catch {
    await rollbackOtpState(userDoc, "emailVerification", previousOtpState);
    throw new AppError("Email delivery failed", 502, "EMAIL_SEND_FAILED");
  }

  if (role !== "admin") {
    const notification = buildRegistrationNotification(role, email);

    createNotificationForAdmins({
      type: notification.type,
      title: notification.title,
      message: notification.message,
      entityType: "user",
      entityId: String(userDoc._id),
      meta: {
        role,
        email,
      },
    }).catch(() => null);
  }

  if (role === "vendor" && vendorSetupResult) {
    createNotificationForAdmins({
      type: "verification_requested",
      title: "New sponsor verification request",
      message: `${vendorSetupResult.businessName} submitted sponsor verification documents.`,
      entityType: "user",
      entityId: String(userDoc._id),
      meta: {
        role: "vendor",
        verificationStatus: vendorSetupResult.verificationStatus,
      },
    }).catch(() => null);
  }

  return {
    userId: String(userDoc._id),
    role,
    email,
    emailOtpSent: true,
    verificationStatus: vendorSetupResult?.verificationStatus || null,
    onboarding: vendorSetupResult?.onboarding,
  };
}

type VendorAuthState = {
  role?: string;
  isEmailVerified?: boolean;
  vendor?: {
    verification?: {
      status?: string | null;
    } | null;
  } | null;
};

function getVendorVerificationStatus(user: VendorAuthState) {
  return String(user?.vendor?.verification?.status || "none")
    .trim()
    .toLowerCase();
}

function assertVendorCanAuthenticate(user: VendorAuthState) {
  if (user.role !== "vendor") return;

  if (!user.isEmailVerified) {
    throw new AppError("Email verification required", 403, ERRORS.FORBIDDEN, {
      reason: "email_verification_required",
      role: "vendor",
    });
  }

  const verificationStatus = getVendorVerificationStatus(user);

  if (verificationStatus === "approved") return;

  if (verificationStatus === "rejected") {
    throw new AppError(
      "Account verification was rejected",
      403,
      ERRORS.FORBIDDEN,
      {
        reason: "vendor_verification_rejected",
        role: "vendor",
        verificationStatus,
      },
    );
  }

  throw new AppError("Account is pending admin approval", 403, ERRORS.FORBIDDEN, {
    reason: "vendor_approval_pending",
    role: "vendor",
    verificationStatus,
  });
}

export async function verifyEmail(email: string, code: string) {
  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  if (user.isEmailVerified) return { verified: true };

  const ev: any = (user as any).emailVerification;
  if (!ev?.codeHash || !ev?.expiresAt)
    throw new AppError("No verification code requested", 400, "BAD_REQUEST");
  if (new Date(ev.expiresAt).getTime() < Date.now())
    throw new AppError("Verification code expired", 400, "TOKEN_EXPIRED");

  const ok = sha256(code) === ev.codeHash;
  if (!ok) {
    (user as any).emailVerification.attempts = (ev.attempts || 0) + 1;
    await user.save();
    throw new AppError("Invalid verification code", 400, "INVALID_CODE");
  }

  user.isEmailVerified = true;
  (user as any).emailVerification = {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };
  await user.save();

  return { verified: true };
}

export async function resendEmailCode(email: string) {
  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  if (user.isEmailVerified) return { sent: false, reason: "already_verified" };

  const previousOtpState = captureOtpState((user as any).emailVerification);

  const code = randomNumericCode(6);
  (user as any).emailVerification.codeHash = sha256(code);
  (user as any).emailVerification.expiresAt = otpExpiry(10);
  (user as any).emailVerification.lastSentAt = new Date();
  (user as any).emailVerification.resendCount =
    ((user as any).emailVerification.resendCount || 0) + 1;
  await user.save();

  try {
    await sendOtpEmail({ to: email, code, purpose: "verify_email_resend" });
  } catch {
    await rollbackOtpState(user, "emailVerification", previousOtpState);
    throw new AppError("Email delivery failed", 502, "EMAIL_SEND_FAILED");
  }

  return { sent: true };
}

export async function login(
  email: string,
  password: string,
): Promise<LoginResult> {
  const user = await UserModel.findOne({ email });
  if (!user)
    throw new AppError("Invalid email or password", 401, "UNAUTHORIZED");
  if (!user.isActive)
    throw new AppError("Account is disabled", 403, "FORBIDDEN");
  if (user.suspendedAt)
    throw new AppError("Account is suspended", 403, "FORBIDDEN");

  const ok = user.passwordHash
    ? await comparePassword(password, user.passwordHash)
    : false;
  if (!ok) throw new AppError("Invalid email or password", 401, "UNAUTHORIZED");
  assertVendorCanAuthenticate(user);

  const payload = {
    sub: String(user._id),
    email: user.email,
    role: user.role as Role,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  user.refreshTokenHash = sha256(refreshToken);
  await user.save();

  return {
    user: {
      id: String(user._id),
      email: user.email,
      role: user.role as Role,
      isEmailVerified: user.isEmailVerified,
      displayName: user.displayName || null,
      avatarUrl: user.avatarUrl || null,
    },
    tokens: { accessToken, refreshToken },
  };
}

export async function refresh(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken);

  const user = await UserModel.findById(payload.sub);
  if (!user) throw new AppError("Unauthorized", 401, "UNAUTHORIZED");
  if (!user.isActive)
    throw new AppError("Account is disabled", 403, ERRORS.FORBIDDEN);
  if (user.suspendedAt)
    throw new AppError("Account is suspended", 403, ERRORS.FORBIDDEN);
  assertVendorCanAuthenticate(user);

  if (
    !user.refreshTokenHash ||
    user.refreshTokenHash !== sha256(refreshToken)
  ) {
    throw new AppError("Refresh token invalid", 401, "UNAUTHORIZED");
  }

  const nextPayload = {
    sub: String(user._id),
    email: user.email,
    role: user.role as Role,
  };
  const accessToken = signAccessToken(nextPayload);
  const nextRefreshToken = signRefreshToken(nextPayload);

  user.refreshTokenHash = sha256(nextRefreshToken);
  await user.save();

  return { accessToken, refreshToken: nextRefreshToken };
}

export async function presignSignupUpload(
  dto: SignupUploadDTO,
): Promise<SignupUploadResult> {
  return createPresignedSignupUpload(dto.scope, {
    fileName: dto.fileName,
    contentType: dto.contentType,
    folder: dto.folder,
  });
}

export async function logout(userId: string) {
  await UserModel.findByIdAndUpdate(userId, { refreshTokenHash: null });
  return { loggedOut: true };
}

export async function forgotPassword(email: string) {
  const user = await UserModel.findOne({ email });
  // Do not reveal existence
  if (!user) return { sent: true };

  const previousOtpState = captureOtpState((user as any).passwordReset);

  const code = randomNumericCode(6);
  (user as any).passwordReset.codeHash = sha256(code);
  (user as any).passwordReset.expiresAt = otpExpiry(10);
  (user as any).passwordReset.lastSentAt = new Date();
  (user as any).passwordReset.resendCount =
    ((user as any).passwordReset.resendCount || 0) + 1;
  await user.save();

  try {
    await sendOtpEmail({ to: email, code, purpose: "forgot_password" });
  } catch {
    await rollbackOtpState(user, "passwordReset", previousOtpState);
    throw new AppError("Email delivery failed", 502, "EMAIL_SEND_FAILED");
  }

  return { sent: true };
}

export async function resetPassword(
  email: string,
  code: string,
  newPassword: string,
) {
  const user = await UserModel.findOne({ email });
  if (!user) throw new AppError("Invalid code or email", 400, "INVALID_CODE");

  const pr: any = (user as any).passwordReset;
  if (!pr?.codeHash || !pr?.expiresAt)
    throw new AppError("No reset requested", 400, "BAD_REQUEST");
  if (new Date(pr.expiresAt).getTime() < Date.now())
    throw new AppError("Reset code expired", 400, "TOKEN_EXPIRED");

  const ok = sha256(code) === pr.codeHash;
  if (!ok) {
    (user as any).passwordReset.attempts = (pr.attempts || 0) + 1;
    await user.save();
    throw new AppError("Invalid reset code", 400, "INVALID_CODE");
  }

  user.passwordHash = await hashPassword(newPassword);
  (user as any).passwordReset = {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };
  user.refreshTokenHash = null; // logout all sessions
  await user.save();

  return { changed: true };
}

export async function acceptInvite(token: string, password: string) {
  const tokenHash = sha256(String(token || ""));

  const athlete: any = await AthleteUserModel.findOne({
    "athlete.invited.isInvited": true,
    "athlete.invited.inviteTokenHash": tokenHash,
  });

  if (!athlete) {
    throw new AppError("Invalid invite token", 400, "INVALID_CODE");
  }

  const expiresAt = athlete?.athlete?.invited?.inviteExpiresAt;
  if (!expiresAt || new Date(expiresAt).getTime() < Date.now()) {
    throw new AppError("Invite token expired", 400, "TOKEN_EXPIRED");
  }

  if (!athlete.isActive) {
    throw new AppError("Account is disabled", 403, "FORBIDDEN");
  }
  if (athlete.suspendedAt) {
    throw new AppError("Account is suspended", 403, "FORBIDDEN");
  }

  athlete.passwordHash = await hashPassword(password);
  athlete.isEmailVerified = true;

  athlete.athlete = athlete.athlete || {};
  athlete.athlete.invited = athlete.athlete.invited || {};
  athlete.athlete.invited.isInvited = false;
  athlete.athlete.invited.inviteTokenHash = null;
  athlete.athlete.invited.inviteExpiresAt = null;

  const payload = {
    sub: String(athlete._id),
    email: athlete.email,
    role: athlete.role as Role,
  };

  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  athlete.refreshTokenHash = sha256(refreshToken);
  await athlete.save();

  return {
    user: {
      id: String(athlete._id),
      email: athlete.email,
      role: athlete.role as Role,
      isEmailVerified: athlete.isEmailVerified,
    },
    tokens: { accessToken, refreshToken },
  };
}
