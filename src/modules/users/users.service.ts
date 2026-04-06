import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { comparePassword, hashPassword } from "../../shared/utils/crypto";
import { UserModel } from "./user.model";
import type {
  ChangeMyPasswordDTO,
  UpdateMyProfileDTO,
  UserSafe,
} from "./users.types";

function normalizeName(value: unknown) {
  const normalized = String(value || "").trim();
  return normalized || null;
}

function splitDisplayName(displayName: unknown) {
  const normalized = String(displayName || "").trim();
  if (!normalized) {
    return { firstName: null as string | null, lastName: null as string | null };
  }

  const [firstName, ...rest] = normalized.split(/\s+/);
  return {
    firstName: firstName || null,
    lastName: rest.length ? rest.join(" ") : null,
  };
}

function buildDisplayName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
  fallback?: unknown,
) {
  const joined = [normalizeName(firstName), normalizeName(lastName)]
    .filter(Boolean)
    .join(" ")
    .trim();

  return joined || normalizeName(fallback);
}

function mapSafeUser(user: any): UserSafe {
  const nameFromDisplay = splitDisplayName(user?.displayName);
  const firstName = normalizeName(user?.firstName) || nameFromDisplay.firstName;
  const lastName = normalizeName(user?.lastName) || nameFromDisplay.lastName;
  const displayName =
    normalizeName(user?.displayName) ||
    buildDisplayName(firstName, lastName, null);

  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    isEmailVerified: !!user.isEmailVerified,
    isActive: !!user.isActive,
    firstName,
    lastName,
    displayName,
    avatarUrl: normalizeName(user.avatarUrl),
    createdAt: new Date(user.createdAt).toISOString(),
    updatedAt: user.updatedAt
      ? new Date(user.updatedAt).toISOString()
      : undefined,
    suspendedAt: user.suspendedAt
      ? new Date(user.suspendedAt).toISOString()
      : null,
  };
}

export async function getMe(userId: string) {
  const u = await UserModel.findById(userId).lean();
  if (!u) return null;
  return mapSafeUser(u);
}

export async function updateMe(userId: string, dto: UpdateMyProfileDTO) {
  const user: any = await UserModel.findById(userId);
  if (!user) throw new AppError("User not found", 404, ERRORS.NOT_FOUND);

  const derivedName = splitDisplayName(user.displayName);
  const currentFirstName = normalizeName(user.firstName) || derivedName.firstName;
  const currentLastName = normalizeName(user.lastName) || derivedName.lastName;

  const nextFirstName =
    dto.firstName !== undefined
      ? normalizeName(dto.firstName)
      : currentFirstName;
  const nextLastName =
    dto.lastName !== undefined ? normalizeName(dto.lastName) : currentLastName;

  user.firstName = nextFirstName;
  user.lastName = nextLastName;
  user.displayName = buildDisplayName(nextFirstName, nextLastName, user.displayName);

  await user.save();
  return mapSafeUser(user.toObject());
}

export async function changeMyPassword(
  userId: string,
  dto: ChangeMyPasswordDTO,
) {
  const user: any = await UserModel.findById(userId);
  if (!user) throw new AppError("User not found", 404, ERRORS.NOT_FOUND);

  if (!user.passwordHash) {
    throw new AppError(
      "Password change is unavailable for this account",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const matches = await comparePassword(dto.currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError(
      "Current password is incorrect",
      401,
      ERRORS.UNAUTHORIZED,
    );
  }

  const sameAsCurrent = await comparePassword(dto.newPassword, user.passwordHash);
  if (sameAsCurrent) {
    throw new AppError(
      "New password must be different from the current password",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  user.passwordHash = await hashPassword(dto.newPassword);
  user.refreshTokenHash = null;
  user.passwordReset = {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };

  await user.save();

  return {
    changed: true,
    loggedOutOtherSessions: true,
  };
}

export async function searchAthletes(query: string, limit = 10) {
  // used in parent "Link your athlete" screen
  const q = query.trim();
  return UserModel.find({
    role: "athlete",
    $or: [
      { email: new RegExp(q, "i") },
      { displayName: new RegExp(q, "i") },
      { "athlete.fullName": new RegExp(q, "i") },
    ],
  })
    .limit(limit)
    .select("_id email role displayName avatarUrl athlete.fullName")
    .lean();
}
