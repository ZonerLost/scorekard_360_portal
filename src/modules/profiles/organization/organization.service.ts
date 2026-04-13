import { AppError } from "../../../middlewares/error.middleware";
import { OrganizationUserModel } from "../../users/user.model";
import {
  isS3Key,
  resolveMediaUrl,
  belongsToUserKeyPrefix,
} from "../../../shared/utils/media";
import { deleteObject } from "../../../shared/utils/s3";
import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import type { OrganizationAboutDTO } from "./organization.types";

type OrgDoc = {
  _id: any;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  organization: {
    name?: string | null;
    cityLocation?: string | null;
    photoUrl?: string | null;
    bio?: string | null;
    contactNumber?: string | null;
    category?: string | null;
    onboarding?: { step?: number; completed?: boolean };
  };
  save: () => Promise<OrgDoc>;
};

async function getOrgById(userId: string): Promise<OrgDoc> {
  const doc = (await OrganizationUserModel.findById(userId)) as OrgDoc | null;
  if (!doc) throw new AppError("Organization not found", 404, "NOT_FOUND");
  return doc;
}

async function cleanupOldPhoto(
  oldKey: string | null | undefined,
  newKey: string,
  userId: string,
) {
  const old = String(oldKey || "").trim();
  if (!old || !isS3Key(old) || old === newKey) return;
  if (!belongsToUserKeyPrefix(old, userId, "avatars")) return;
  try {
    await deleteObject({ bucket: env.AWS_S3_BUCKET, key: old });
  } catch (err) {
    logger.warn({ err, key: old }, "Skipping old org photo cleanup");
  }
}

async function formatProfile(doc: OrgDoc) {
  const org = doc.organization || {};
  const photoKey = String(org.photoUrl || "").trim() || null;
  const step = org.onboarding?.step ?? 0;
  const completed = !!org.onboarding?.completed;
  const photoUrl = photoKey ? await resolveMediaUrl(photoKey) : "";

  return {
    id: String(doc._id),
    email: doc.email || "",
    role: doc.role,
    name: org.name ?? null,
    cityLocation: org.cityLocation ?? null,
    bio: org.bio ?? null,
    contactNumber: org.contactNumber ?? null,
    category: org.category ?? null,
    photo: { key: photoKey, url: photoUrl },
    photoUrl,
    onboarding: { step, completed },
  };
}

export async function getOrganizationProfile(userId: string) {
  const doc = await getOrgById(userId);
  return formatProfile(doc);
}

export async function updateOrganizationAbout(
  userId: string,
  dto: OrganizationAboutDTO,
) {
  const doc = await getOrgById(userId);
  const org = (doc.organization || {}) as any;

  if (dto.photoUrl !== undefined) {
    const nextKey = String(dto.photoUrl).trim();
    if (!isS3Key(nextKey)) {
      throw new AppError("photoUrl must be a valid S3 key", 422, "VALIDATION_ERROR");
    }
    if (!belongsToUserKeyPrefix(nextKey, userId, "avatars")) {
      throw new AppError(
        `photoUrl must be inside avatars/users/${userId}/`,
        422,
        "VALIDATION_ERROR",
      );
    }
    await cleanupOldPhoto(org.photoUrl, nextKey, userId);
    org.photoUrl = nextKey;
    doc.avatarUrl = nextKey;
  }

  const nameValue =
    dto.name !== undefined ? dto.name :
    dto.businessName !== undefined ? dto.businessName :
    dto.fullName !== undefined ? dto.fullName :
    undefined;

  if (nameValue !== undefined) {
    org.name = nameValue;
    doc.displayName = nameValue || doc.displayName;
  }

  const bioValue =
    dto.bio !== undefined ? dto.bio :
    dto.description !== undefined ? dto.description :
    undefined;

  if (bioValue !== undefined) org.bio = bioValue;

  if (dto.cityLocation !== undefined) org.cityLocation = dto.cityLocation;

  const contactValue =
    dto.contactNumber !== undefined ? dto.contactNumber :
    dto.phone !== undefined ? dto.phone :
    undefined;

  if (contactValue !== undefined) org.contactNumber = contactValue;

  const categoryValue =
    dto.category !== undefined ? dto.category :
    dto.type !== undefined ? dto.type :
    undefined;

  if (categoryValue !== undefined) org.category = categoryValue;

  const currentStep = org.onboarding?.step ?? 0;
  const allFilled = !!(org.name && org.bio);
  org.onboarding = {
    step: Math.max(currentStep, 1),
    completed: allFilled,
  };

  doc.organization = org;
  await doc.save();
  return formatProfile(doc);
}
