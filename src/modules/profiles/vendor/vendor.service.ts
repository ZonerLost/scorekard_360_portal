import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { AppError } from "../../../middlewares/error.middleware";
import { ERRORS } from "../../../shared/constants/errors";
import {
  belongsToUserKeyPrefix,
  isS3Key,
  resolveMediaUrl,
} from "../../../shared/utils/media";
import { deleteObject } from "../../../shared/utils/s3";
import { createNotificationForAdmins } from "../../notifications/notifications.service";
import { VendorUserModel } from "../../users/user.model";
import type {
  VendorAboutDTO,
  VendorDocumentDTO,
  VendorRegistrationDTO,
} from "./vendor.types";

type KeyFolder = "avatars" | "documents";

type VendorVerificationState = {
  status?: string;
  documentUrls?: string[];
  submittedAt?: Date | null;
  reviewedAt?: Date | null;
  notes?: string | null;
};

type VendorProfileState = {
  businessName?: string | null;
  contactNumber?: string | null;
  sport?: string | null;
  cityLocation?: string | null;
  photoUrl?: string | null;
  bio?: string | null;
  verification?: VendorVerificationState;
  onboarding?: { step?: number; completed?: boolean };
};

type VendorDoc = {
  _id: unknown;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isEmailVerified?: boolean;
  vendor: VendorProfileState;
  save: () => Promise<VendorDoc>;
};

function normalizeText(value: unknown) {
  return String(value || "").trim();
}

function normalizeOptionalText(value: unknown) {
  const normalized = normalizeText(value);
  return normalized || null;
}

function uniqueStrings(values: unknown[]) {
  return Array.from(
    new Set(values.map((value) => normalizeText(value)).filter(Boolean)),
  );
}

function normalizeRegistrationScope(value: unknown) {
  const normalized = normalizeText(value);
  if (!normalized || !/^[a-zA-Z0-9_-]{8,80}$/.test(normalized)) {
    throw new AppError(
      "registrationScope is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
  return normalized;
}

function belongsToRegistrationScopeKeyPrefix(
  key: string,
  scope: string,
  folder: KeyFolder,
) {
  if (!isS3Key(key)) return false;
  return key.startsWith(`${folder}/registrations/vendors/${scope}/`);
}

function assertVendorMediaKey(params: {
  key: string;
  fieldName: string;
  userId: string;
  folder: KeyFolder;
  registrationScope?: string;
}) {
  const normalizedKey = normalizeText(params.key);
  if (!isS3Key(normalizedKey)) {
    throw new AppError(
      `${params.fieldName} must be a valid S3 key`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (belongsToUserKeyPrefix(normalizedKey, params.userId, params.folder)) {
    return normalizedKey;
  }

  if (
    params.registrationScope &&
    belongsToRegistrationScopeKeyPrefix(
      normalizedKey,
      params.registrationScope,
      params.folder,
    )
  ) {
    return normalizedKey;
  }

  throw new AppError(
    `${params.fieldName} must belong to the expected upload scope`,
    422,
    ERRORS.VALIDATION_ERROR,
  );
}

function pickBusinessName(
  dto: Pick<VendorRegistrationDTO | VendorAboutDTO, "companyName" | "businessName">,
) {
  return normalizeText(dto.companyName) || normalizeText(dto.businessName);
}

function pickDescription(
  dto: Pick<VendorRegistrationDTO | VendorAboutDTO, "description" | "bio">,
) {
  return normalizeText(dto.description) || normalizeText(dto.bio);
}

function pickPhotoKey(
  dto: Pick<
    VendorRegistrationDTO | VendorAboutDTO,
    "photoUrl" | "companyLogoKey" | "logoKey"
  >,
) {
  return (
    normalizeText(dto.photoUrl) ||
    normalizeText(dto.companyLogoKey) ||
    normalizeText(dto.logoKey)
  );
}

function pickDocumentKeys(
  dto: Pick<
    VendorRegistrationDTO | VendorDocumentDTO,
    "documentUrl" | "documentUrls" | "documentKeys"
  >,
) {
  return uniqueStrings([
    ...(dto.documentUrls || []),
    ...(dto.documentKeys || []),
    dto.documentUrl || "",
  ]);
}

function hasVendorCoreProfile(vendor: VendorProfileState) {
  return Boolean(
    normalizeText(vendor.businessName) &&
      normalizeText(vendor.contactNumber) &&
      normalizeText(vendor.bio) &&
      normalizeText(vendor.sport),
  );
}

function buildOnboardingState(vendor: VendorProfileState, step: number) {
  const currentStep = Number(vendor.onboarding?.step || 0);
  const documentCount = vendor.verification?.documentUrls?.length || 0;
  const completed = hasVendorCoreProfile(vendor) && documentCount > 0;

  vendor.onboarding = {
    step: Math.max(currentStep, step),
    completed,
  };

  return vendor.onboarding;
}

async function cleanupOwnedKeys(
  currentKeys: Array<string | null | undefined>,
  nextKeys: string[],
  userId: string,
  folder: KeyFolder,
) {
  const nextKeySet = new Set(nextKeys);

  const deleteTasks = currentKeys
    .map((key) => normalizeText(key))
    .filter((key) => key && belongsToUserKeyPrefix(key, userId, folder))
    .filter((key) => !nextKeySet.has(key))
    .map(async (key) => {
      try {
        await deleteObject({ bucket: env.AWS_S3_BUCKET, key });
      } catch (err) {
        logger.warn({ err, key, userId, folder }, "Skipping old vendor media cleanup");
      }
    });

  await Promise.all(deleteTasks);
}

async function getVendorById(userId: string): Promise<VendorDoc> {
  const doc = (await VendorUserModel.findById(userId)) as VendorDoc | null;
  if (!doc) {
    throw new AppError("Vendor not found", 404, ERRORS.NOT_FOUND);
  }
  return doc;
}

async function formatVendorProfile(doc: VendorDoc) {
  const vendor = doc.vendor || {};
  const photoKey = normalizeOptionalText(vendor.photoUrl);
  const documentKeys = uniqueStrings(vendor.verification?.documentUrls || []);

  const [photoUrl, documentUrls] = await Promise.all([
    photoKey ? resolveMediaUrl(photoKey) : Promise.resolve(""),
    Promise.all(documentKeys.map((key) => resolveMediaUrl(key))),
  ]);

  return {
    id: String(doc._id),
    email: doc.email || "",
    role: doc.role,
    displayName: doc.displayName || normalizeOptionalText(vendor.businessName),
    avatarUrl: photoUrl || doc.avatarUrl || "",
    isEmailVerified: !!doc.isEmailVerified,
    vendor: {
      businessName: normalizeOptionalText(vendor.businessName),
      companyName: normalizeOptionalText(vendor.businessName),
      contactNumber: normalizeOptionalText(vendor.contactNumber),
      sport: normalizeOptionalText(vendor.sport),
      cityLocation: normalizeOptionalText(vendor.cityLocation),
      bio: normalizeOptionalText(vendor.bio),
      description: normalizeOptionalText(vendor.bio),
      photo: { key: photoKey, url: photoUrl },
      photoUrl,
      logo: { key: photoKey, url: photoUrl },
      logoUrl: photoUrl,
      verification: {
        status: normalizeText(vendor.verification?.status) || "none",
        submittedAt: vendor.verification?.submittedAt || null,
        reviewedAt: vendor.verification?.reviewedAt || null,
        notes: normalizeOptionalText(vendor.verification?.notes),
        documentKeys,
        documentUrls,
        documents: documentKeys.map((key, index) => ({
          key,
          url: documentUrls[index] || "",
        })),
      },
      onboarding: {
        step: Number(vendor.onboarding?.step || 0),
        completed: !!vendor.onboarding?.completed,
      },
    },
  };
}

export async function bootstrapVendorRegistration(
  userDoc: VendorDoc,
  dto: VendorRegistrationDTO,
) {
  const userId = String(userDoc._id);
  const registrationScope = normalizeRegistrationScope(dto.registrationScope);
  const businessName = pickBusinessName(dto);
  const description = pickDescription(dto);
  const photoCandidate = pickPhotoKey(dto);
  const documentCandidates = pickDocumentKeys(dto);

  if (!businessName) {
    throw new AppError(
      "companyName is required for vendor registration",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (!normalizeText(dto.contactNumber)) {
    throw new AppError(
      "contactNumber is required for vendor registration",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (!description) {
    throw new AppError(
      "description is required for vendor registration",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (!normalizeText(dto.sport)) {
    throw new AppError(
      "sport is required for vendor registration",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (!documentCandidates.length) {
    throw new AppError(
      "At least one verification document is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const photoKey = photoCandidate
    ? assertVendorMediaKey({
        key: photoCandidate,
        fieldName: "companyLogoKey",
        userId,
        folder: "avatars",
        registrationScope,
      })
    : null;

  const documentKeys = documentCandidates.map((key) =>
    assertVendorMediaKey({
      key,
      fieldName: "documentKeys",
      userId,
      folder: "documents",
      registrationScope,
    }),
  );

  userDoc.vendor = {
    ...(userDoc.vendor || {}),
    businessName,
    contactNumber: normalizeOptionalText(dto.contactNumber),
    sport: normalizeOptionalText(dto.sport),
    cityLocation: normalizeOptionalText(dto.cityLocation),
    photoUrl: photoKey,
    bio: description,
    verification: {
      status: "pending",
      documentUrls: documentKeys,
      submittedAt: new Date(),
      reviewedAt: null,
      notes: null,
    },
  };

  buildOnboardingState(userDoc.vendor, 2);

  userDoc.displayName = businessName;
  userDoc.avatarUrl = photoKey;

  await userDoc.save();

  return {
    businessName,
    verificationStatus: normalizeText(userDoc.vendor.verification?.status) || "none",
    onboarding: {
      step: Number(userDoc.vendor.onboarding?.step || 0),
      completed: !!userDoc.vendor.onboarding?.completed,
    },
  };
}

export async function getVendorProfile(userId: string) {
  const doc = await getVendorById(userId);
  return formatVendorProfile(doc);
}

export async function updateVendorAbout(userId: string, dto: VendorAboutDTO) {
  const doc = await getVendorById(userId);
  const vendor = doc.vendor || {};

  const businessName = pickBusinessName(dto);
  const description = pickDescription(dto);
  const photoCandidate = pickPhotoKey(dto);

  if (businessName) {
    vendor.businessName = businessName;
    doc.displayName = businessName;
  }

  if (dto.contactNumber !== undefined) {
    vendor.contactNumber = normalizeOptionalText(dto.contactNumber);
  }

  if (description) {
    vendor.bio = description;
  } else if (dto.description !== undefined || dto.bio !== undefined) {
    vendor.bio = null;
  }

  if (dto.sport !== undefined) {
    vendor.sport = normalizeOptionalText(dto.sport);
  }

  if (dto.cityLocation !== undefined) {
    vendor.cityLocation = normalizeOptionalText(dto.cityLocation);
  }

  if (photoCandidate) {
    const nextPhotoKey = assertVendorMediaKey({
      key: photoCandidate,
      fieldName: "photoUrl",
      userId,
      folder: "avatars",
    });

    await cleanupOwnedKeys([vendor.photoUrl], [nextPhotoKey], userId, "avatars");

    vendor.photoUrl = nextPhotoKey;
    doc.avatarUrl = nextPhotoKey;
  }

  buildOnboardingState(vendor, 1);

  doc.vendor = vendor;
  await doc.save();

  return formatVendorProfile(doc);
}

export async function submitVendorDocuments(
  userId: string,
  dto: VendorDocumentDTO,
) {
  const doc = await getVendorById(userId);
  const vendor = doc.vendor || {};
  const documentKeys = pickDocumentKeys(dto);

  if (!documentKeys.length) {
    throw new AppError(
      "At least one verification document is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const normalizedDocumentKeys = documentKeys.map((key) =>
    assertVendorMediaKey({
      key,
      fieldName: "documentKeys",
      userId,
      folder: "documents",
    }),
  );

  await cleanupOwnedKeys(
    vendor.verification?.documentUrls || [],
    normalizedDocumentKeys,
    userId,
    "documents",
  );

  vendor.verification = {
    status: "pending",
    documentUrls: normalizedDocumentKeys,
    submittedAt: new Date(),
    reviewedAt: null,
    notes: null,
  };

  buildOnboardingState(vendor, 2);

  doc.vendor = vendor;
  await doc.save();

  createNotificationForAdmins({
    type: "verification_requested",
    title: "Vendor verification resubmitted",
    message: `${normalizeText(vendor.businessName) || doc.email} submitted updated sponsor verification documents.`,
    entityType: "user",
    entityId: String(doc._id),
    meta: {
      role: "vendor",
      verificationStatus: normalizeText(vendor.verification?.status) || "pending",
    },
  }).catch(() => null);

  return formatVendorProfile(doc);
}
