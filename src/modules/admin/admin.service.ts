import mongoose from "mongoose";
import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import { ROLES } from "../../shared/constants/roles";
import type { Role } from "../../shared/constants/roles";
import { hashPassword } from "../../shared/utils/crypto";
import { isS3Key, resolveMediaUrl } from "../../shared/utils/media";
import {
  AdminUserModel,
  AthleteUserModel,
  ParentUserModel,
  UserModel,
} from "../users/user.model";
import * as reviewsService from "../reviews/reviews.service";
import { createNotification } from "../notifications/notifications.service";
import type {
  AdminUserDocumentStatus,
  AdminUsersQuery,
  ModerationQueueQuery,
} from "./admin.types";

const roleSet = new Set<string>(ROLES);

function isRole(value: unknown): value is Role {
  return typeof value === "string" && roleSet.has(value);
}

function normalizeText(value: unknown) {
  return String(value || "").trim();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildDisplayName(user: any) {
  const fromShared = [
    normalizeText(user.firstName),
    normalizeText(user.lastName),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return (
    fromShared ||
    normalizeText(user.displayName) ||
    normalizeText(user.parent?.fullName) ||
    normalizeText(user.athlete?.fullName) ||
    normalizeText(user.coach?.fullName) ||
    normalizeText(user.organization?.name) ||
    normalizeText(user.vendor?.businessName) ||
    normalizeText(user.email).split("@")[0] ||
    ""
  );
}

function mapAccountStatus(user: any): "active" | "inactive" {
  return user.isActive && !user.suspendedAt ? "active" : "inactive";
}

function mapDocumentStatus(user: any): AdminUserDocumentStatus {
  const raw =
    user.role === "parent"
      ? normalizeText(user.parent?.verification?.status).toLowerCase()
      : user.role === "athlete"
        ? normalizeText(user.athlete?.verification?.status).toLowerCase()
        : "";

  if (raw === "approved") return "approved";
  if (raw === "rejected") return "rejected";
  return "pending";
}

function getDocumentNotes(user: any) {
  return user.role === "parent"
    ? user.parent?.verification?.notes || ""
    : user.role === "athlete"
      ? user.athlete?.verification?.notes || ""
      : "";
}

async function resolveUserAvatar(user: any) {
  const candidate =
    normalizeText(user.avatarUrl) ||
    normalizeText(user.parent?.photoUrl) ||
    normalizeText(user.athlete?.photoUrl) ||
    normalizeText(user.coach?.photoUrl) ||
    normalizeText(user.organization?.photoUrl) ||
    normalizeText(user.vendor?.photoUrl);

  if (!candidate) return "";
  if (isS3Key(candidate)) return resolveMediaUrl(candidate);
  return candidate;
}

async function mapAdminUser(user: any) {
  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: user.role,
    status: mapAccountStatus(user),
    document: mapDocumentStatus(user),
    registrationDate: user.createdAt,
    avatarUrl: await resolveUserAvatar(user),
    isActive: !!user.isActive,
    isEmailVerified: !!user.isEmailVerified,
    suspendedAt: user.suspendedAt || null,
    displayName: normalizeText(user.displayName) || null,
    documentNotes: getDocumentNotes(user),
  };
}

function buildUsersFilter(query: AdminUsersQuery) {
  const andClauses: any[] = [];

  if (query.role) {
    andClauses.push({ role: query.role });
  }

  if (query.status === "active") {
    andClauses.push({ isActive: true, suspendedAt: null });
  } else if (query.status === "inactive") {
    andClauses.push({
      $or: [{ isActive: false }, { suspendedAt: { $ne: null } }],
    });
  }

  if (query.document) {
    const statuses =
      query.document === "pending"
        ? ["pending", "none"]
        : [query.document];

    andClauses.push({
      $or: [
        {
          role: "parent",
          "parent.verification.status": { $in: statuses },
        },
        {
          role: "athlete",
          "athlete.verification.status": { $in: statuses },
        },
      ],
    });
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [
        { email: rx },
        { displayName: rx },
        { firstName: rx },
        { lastName: rx },
        { "parent.fullName": rx },
        { "athlete.fullName": rx },
      ],
    });
  }

  if (!andClauses.length) return {};
  if (andClauses.length === 1) return andClauses[0];
  return { $and: andClauses };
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

export async function listUsers(query: AdminUsersQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  const filter = buildUsersFilter(query);

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select({
        email: 1,
        role: 1,
        isActive: 1,
        isEmailVerified: 1,
        suspendedAt: 1,
        createdAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        avatarUrl: 1,
        parent: 1,
        athlete: 1,
        coach: 1,
        organization: 1,
        vendor: 1,
      })
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: await Promise.all(items.map((item: any) => mapAdminUser(item))),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function getUserDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("User id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const user = await UserModel.findById(id)
    .select({
      email: 1,
      role: 1,
      isActive: 1,
      isEmailVerified: 1,
      suspendedAt: 1,
      createdAt: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      avatarUrl: 1,
      parent: 1,
      athlete: 1,
      coach: 1,
      organization: 1,
      vendor: 1,
    })
    .lean();

  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  const base = await mapAdminUser(user);

  return {
    ...base,
    documentVerification: {
      status: base.document,
      notes: getDocumentNotes(user),
    },
  };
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
