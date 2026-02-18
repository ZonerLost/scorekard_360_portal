import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import {
  AdminUserModel,
  ParentUserModel,
  AthleteUserModel,
  UserModel,
} from "../users/user.model";
import { hashPassword } from "../../shared/utils/crypto";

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
  });
  return { suspended: true };
}

export async function unsuspendUser(id: string) {
  await UserModel.findByIdAndUpdate(id, {
    suspendedAt: null,
    suspensionReason: null,
  });
  return { suspended: false };
}

export async function verifyParent(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const u: any = await ParentUserModel.findById(id);
  if (!u) throw new AppError("Parent not found", 404, "NOT_FOUND");

  u.parent.verification.status = status;
  u.parent.verification.reviewedAt = new Date();
  u.parent.verification.notes = notes ?? null;

  await u.save();
  return { status };
}

export async function verifyAthlete(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const u: any = await AthleteUserModel.findById(id);
  if (!u) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  u.athlete.verification.status = status;
  u.athlete.verification.reviewedAt = new Date();
  u.athlete.verification.notes = notes ?? null;

  await u.save();
  return { status };
}
