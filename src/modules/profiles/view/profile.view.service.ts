import mongoose from "mongoose";
import type { Role } from "../../../shared/constants/roles";
import { AppError } from "../../../middlewares/error.middleware";
import { UserModel } from "../../users/user.model";
import { ProgramFollowModel } from "../../programs/programFollow.model";
import { resolveMediaField } from "../profiles.utils";

type ProfileViewer = {
  id: string;
  role: Role;
  email?: string;
};

type Visibility = "public" | "private" | "invite_only";

function asId(value: unknown) {
  return String(value);
}

function canSeeField(
  visibility: Visibility | undefined,
  hasFullAccess: boolean,
) {
  if (hasFullAccess) return true;
  return visibility === "public";
}

function requireValidObjectId(id: string) {
  const normalized = String(id || "").trim();
  if (!mongoose.isValidObjectId(normalized)) {
    throw new AppError("Invalid user id", 422, "VALIDATION_ERROR");
  }
  return normalized;
}

export async function getUserProfileForViewer(
  targetUserId: string,
  viewer: ProfileViewer,
) {
  const normalizedUserId = requireValidObjectId(targetUserId);

  const target = (await UserModel.findById(normalizedUserId)
    .select({
      role: 1,
      displayName: 1,
      avatarUrl: 1,
      parent: 1,
      athlete: 1,
    })
    .lean()) as any;

  if (!target) {
    throw new AppError("User not found", 404, "NOT_FOUND");
  }

  const role = String(target.role || "") as Role;
  const isSelf = asId(target._id) === String(viewer.id);

  const photoKey =
    role === "parent"
      ? target.parent?.photoUrl
      : role === "athlete"
        ? target.athlete?.photoUrl
        : target.avatarUrl;

  const photo = await resolveMediaField(photoKey);
  const displayName =
    target.displayName ??
    target.parent?.fullName ??
    target.athlete?.fullName ??
    null;

  const base = {
    id: asId(target._id),
    role,
    displayName,
    photo,
  };

  if (role === "parent") {
    return {
      ...base,
      parent: {
        fullName: target.parent?.fullName ?? displayName,
        bio: target.parent?.bio ?? null,
        gender: target.parent?.gender ?? null,
        cityLocation: target.parent?.cityLocation ?? null,
        sportInterests: target.parent?.sportInterests ?? [],
        interests: target.parent?.interests ?? [],
      },
    };
  }

  if (role === "athlete") {
    const linkedParentId = target.athlete?.linkedParent
      ? asId(target.athlete.linkedParent)
      : null;
    const isLinkedParent =
      String(viewer.role) === "parent" &&
      !!linkedParentId &&
      linkedParentId === viewer.id;
    const hasFullAccess = isSelf || isLinkedParent;

    const privacy = (target.athlete?.privacy || {}) as {
      location?: Visibility;
      positions?: Visibility;
      achievements?: Visibility;
      badges?: Visibility;
      following?: Visibility;
      reviews?: Visibility;
    };

    const canSeeLocation = canSeeField(privacy.location, hasFullAccess);
    const canSeePositions = canSeeField(privacy.positions, hasFullAccess);
    const canSeeAchievements = canSeeField(privacy.achievements, hasFullAccess);
    const canSeeBadges = canSeeField(privacy.badges, hasFullAccess);
    const canSeeFollowing = canSeeField(privacy.following, hasFullAccess);
    const canSeeReviews = canSeeField(privacy.reviews, hasFullAccess);

    const followingPrograms = canSeeFollowing
      ? await ProgramFollowModel.countDocuments({ userId: target._id })
      : null;
    const totalReviews = canSeeReviews ? 0 : null;

    return {
      ...base,
      athlete: {
        fullName: target.athlete?.fullName ?? displayName,
        bio: target.athlete?.bio ?? null,
        gender: target.athlete?.gender ?? null,
        dob: hasFullAccess ? (target.athlete?.dob ?? null) : null,
        sport: target.athlete?.sport ?? null,
        cityLocation: canSeeLocation
          ? (target.athlete?.cityLocation ?? null)
          : null,
        position: canSeePositions ? (target.athlete?.position ?? null) : null,
        achievementsText: canSeeAchievements
          ? (target.athlete?.achievementsText ?? null)
          : null,
        badges: canSeeBadges ? (target.athlete?.badges ?? null) : null,
        stats: {
          followingPrograms,
          totalReviews,
        },
        privacy: hasFullAccess ? target.athlete?.privacy || {} : undefined,
      },
    };
  }

  return base;
}
