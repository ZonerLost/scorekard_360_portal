import { AppError } from "../../../middlewares/error.middleware";
import { VendorUserModel } from "../../users/user.model";
import {
  isS3Key,
  resolveMediaUrl,
  belongsToUserKeyPrefix,
} from "../../../shared/utils/media";
import { deleteObject } from "../../../shared/utils/s3";
import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import type { VendorAboutDTO } from "./vendor.types";

type VendorDoc = {
  _id: any;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  vendor: {
    businessName?: string | null;
    cityLocation?: string | null;
    photoUrl?: string | null;
    bio?: string | null;
    onboarding?: { step?: number; completed?: boolean };
  };
  save: () => Promise<VendorDoc>;
};

async function getVendorById(userId: string): Promise<VendorDoc> {
  const doc = (await VendorUserModel.findById(userId)) as VendorDoc | null;
  if (!doc) throw new AppError("Vendor not found", 404, "NOT_FOUND");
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
    logger.warn({ err, key: old }, "Skipping old vendor photo cleanup");
  }
}

async function formatProfile(doc: VendorDoc) {
  const vendor = doc.vendor || {};
  const photoKey = String(vendor.photoUrl || "").trim() || null;
  const step = vendor.onboarding?.step ?? 0;
  const completed = !!vendor.onboarding?.completed;
  const photoUrl = photoKey ? await resolveMediaUrl(photoKey) : "";

  return {
    id: String(doc._id),
    email: doc.email || "",
    role: doc.role,
    businessName: vendor.businessName ?? null,
    cityLocation: vendor.cityLocation ?? null,
    bio: vendor.bio ?? null,
    photo: { key: photoKey, url: photoUrl },
    photoUrl,
    onboarding: { step, completed },
  };
}

export async function getVendorProfile(userId: string) {
  const doc = await getVendorById(userId);
  return formatProfile(doc);
}

export async function updateVendorAbout(userId: string, dto: VendorAboutDTO) {
  const doc = await getVendorById(userId);
  const vendor = (doc.vendor || {}) as any;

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
    await cleanupOldPhoto(vendor.photoUrl, nextKey, userId);
    vendor.photoUrl = nextKey;
    doc.avatarUrl = nextKey;
  }

  if (dto.businessName !== undefined) {
    vendor.businessName = dto.businessName;
    doc.displayName = dto.businessName || doc.displayName;
  }
  if (dto.cityLocation !== undefined) vendor.cityLocation = dto.cityLocation;
  if (dto.bio !== undefined) vendor.bio = dto.bio;

  const currentStep = vendor.onboarding?.step ?? 0;
  const allFilled = !!(vendor.businessName && vendor.cityLocation);
  vendor.onboarding = {
    step: Math.max(currentStep, 1),
    completed: allFilled,
  };

  doc.vendor = vendor;
  await doc.save();
  return formatProfile(doc);
}
