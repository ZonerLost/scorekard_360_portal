import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import { ROLES } from "../../shared/constants/roles";
import type { Role } from "../../shared/constants/roles";
import { hashPassword } from "../../shared/utils/crypto";
import {
  AdminUserModel,
  AthleteUserModel,
  ParentUserModel,
  UserModel,
} from "../users/user.model";
import * as reviewsService from "../reviews/reviews.service";
import { createNotification } from "../notifications/notifications.service";
import type { ModerationQueueQuery } from "./admin.types";

const roleSet = new Set<string>(ROLES);

function isRole(value: unknown): value is Role {
  return typeof value === "string" && roleSet.has(value);
}

export async function bootstrapAdmin(
  secret: string,
  email: string, 
  password: string,
) {
  if (secret !== env.ADMIN_BOOTSTRAP_SECRET)
    throw new AppError("Forbidden", 403, "FORBIDDEN");

  const exists = await UserModel.findOne({ role: "admin" }).lean();
  if (exists) throw new AppError("Admin already exists", 409, "CONFLICT");

  const passwordHash = await hashPassword(password);
  const admin = await AdminUserModel.create({
    role: "admin",
    email,
    passwordHash,
    isEmailVerified: true,
    admin: { permissions: ["*"] },
  });

  return { adminId: String(admin._id) };
}

export async function listUsers(page = 1, limit = 20) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    UserModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    UserModel.countDocuments(),
  ]);
  return { items, page, limit, total, pages: Math.ceil(total / limit) };
}

export async function suspendUser(id: string, reason?: string) {
  await UserModel.findByIdAndUpdate(id, {
    suspendedAt: new Date(),
    suspensionReason: reason || "Suspended by admin",
  }, { new: true });

  createNotification({
    userId: id,
    type: "account_status",
    title: "Account suspended",
    message: reason || "Your account has been suspended by an admin.",
    entityType: "user",
    entityId: id,
  }).catch(() => null);

  return { suspended: true };
}

export async function unsuspendUser(id: string) {
  await UserModel.findByIdAndUpdate(id, {
    suspendedAt: null,
    suspensionReason: null,
  }, { new: true });

  createNotification({
    userId: id,
    type: "account_status",
    title: "Account reinstated",
    message: "Your account suspension has been lifted.",
    entityType: "user",
    entityId: id,
  }).catch(() => null);

  return { suspended: false };
}

export async function changeUserRole(id: string, role: unknown) {
  if (!isRole(role)) {
    throw new AppError("Invalid role", 422, "VALIDATION_ERROR");
  }

  const user = await UserModel.findByIdAndUpdate(
    id,
    { role },
    { new: true },
  ).lean();

  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  return {
    id: String(user._id),
    role: user.role,
  };
}

export async function verifyParent(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await ParentUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "parent.verification.status": status,
        "parent.verification.reviewedAt": new Date(),
        "parent.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) throw new AppError("Parent not found", 404, "NOT_FOUND");

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function verifyAthlete(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await AthleteUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "athlete.verification.status": status,
        "athlete.verification.reviewedAt": new Date(),
        "athlete.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function listReviewModerationQueue(query: ModerationQueueQuery) {
  return reviewsService.listModerationQueue(query);
}

export async function approveReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "approved",
    reason,
  );
}

export async function rejectReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "rejected",
    reason,
  );
}

export async function flagReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "flagged",
    reason,
  );
}
