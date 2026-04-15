import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import { AppError } from "../../../middlewares/error.middleware";
import { ERRORS } from "../../../shared/constants/errors";
import {
  randomNumericCode,
  sha256,
} from "../../../shared/utils/crypto";
import {
  belongsToUserKeyPrefix,
  isS3Key,
  resolveMediaUrl,
} from "../../../shared/utils/media";
import { deleteObject } from "../../../shared/utils/s3";
import { sendOtpEmail } from "../../../shared/services/email/email.service";
import { createNotificationForAdmins } from "../../notifications/notifications.service";
import { UserModel, VendorUserModel } from "../../users/user.model";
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
  phoneNumber?: string | null;
  category?: string | null;
  verification?: VendorVerificationState;
  onboarding?: { step?: number; completed?: boolean };
};

type EmailVerificationState = {
  codeHash?: string | null;
  expiresAt?: Date | null;
  attempts?: number;
  lastSentAt?: Date | null;
  resendCount?: number;
};

type VendorDoc = {
  _id: unknown;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isEmailVerified?: boolean;
  refreshTokenHash?: string | null;
  createdAt?: Date | string | null;
  updatedAt?: Date | string | null;
  emailVerification?: EmailVerificationState;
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

function normalizeEmail(value: unknown) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized || null;
}

function uniqueStrings(values: unknown[]) {
  return Array.from(
    new Set(values.map((value) => normalizeText(value)).filter(Boolean)),
  );
}

function otpExpiry(minutes = 10) {
  return new Date(Date.now() + minutes * 60 * 1000);
}

type EmailStateSnapshot = {
  email: string;
  isEmailVerified: boolean;
  refreshTokenHash: string | null;
  emailVerification: {
    codeHash: string | null;
    expiresAt: Date | null;
    attempts: number;
    lastSentAt: Date | null;
    resendCount: number;
  };
};

function captureEmailState(doc: VendorDoc): EmailStateSnapshot {
  return {
    email: doc.email,
    isEmailVerified: !!doc.isEmailVerified,
    refreshTokenHash: doc.refreshTokenHash || null,
    emailVerification: {
      codeHash: doc.emailVerification?.codeHash || null,
      expiresAt: doc.emailVerification?.expiresAt || null,
      attempts: Number(doc.emailVerification?.attempts || 0),
      lastSentAt: doc.emailVerification?.lastSentAt || null,
      resendCount: Number(doc.emailVerification?.resendCount || 0),
    },
  };
}

async function rollbackEmailState(doc: VendorDoc, snapshot: EmailStateSnapshot) {
  doc.email = snapshot.email;
  doc.isEmailVerified = snapshot.isEmailVerified;
  doc.refreshTokenHash = snapshot.refreshTokenHash;
  doc.emailVerification = {
    codeHash: snapshot.emailVerification.codeHash,
    expiresAt: snapshot.emailVerification.expiresAt,
    attempts: snapshot.emailVerification.attempts,
    lastSentAt: snapshot.emailVerification.lastSentAt,
    resendCount: snapshot.emailVerification.resendCount,
  };
  await doc.save();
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
  const registrationDate =
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString().slice(0, 10)
      : normalizeText(doc.createdAt).slice(0, 10) || null;

  const [photoUrl, documentUrls] = await Promise.all([
    photoKey ? resolveMediaUrl(photoKey) : Promise.resolve(""),
    Promise.all(documentKeys.map((key) => resolveMediaUrl(key))),
  ]);

  return {
    id: String(doc._id),
    email: doc.email || "",
    companyEmail: doc.email || "",
    role: doc.role,
    displayName: doc.displayName || normalizeOptionalText(vendor.businessName),
    avatarUrl: photoUrl || doc.avatarUrl || "",
    registrationDate,
    companyName: normalizeOptionalText(vendor.businessName),
    contactNumber: normalizeOptionalText(vendor.contactNumber),
    phoneNumber: normalizeOptionalText((vendor as any).phoneNumber),
    category: normalizeOptionalText((vendor as any).category),
    sports: normalizeOptionalText(vendor.sport),
    description: normalizeOptionalText(vendor.bio),
    profileImageUrl: photoUrl || doc.avatarUrl || "",
    isEmailVerified: !!doc.isEmailVerified,
    vendor: {
      businessName: normalizeOptionalText(vendor.businessName),
      companyName: normalizeOptionalText(vendor.businessName),
      email: doc.email || "",
      companyEmail: doc.email || "",
      contactNumber: normalizeOptionalText(vendor.contactNumber),
      phoneNumber: normalizeOptionalText((vendor as any).phoneNumber),
      category: normalizeOptionalText((vendor as any).category),
      sport: normalizeOptionalText(vendor.sport),
      sports: normalizeOptionalText(vendor.sport),
      cityLocation: normalizeOptionalText(vendor.cityLocation),
      bio: normalizeOptionalText(vendor.bio),
      description: normalizeOptionalText(vendor.bio),
      registrationDate,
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

  // Safely extract plain object from Mongoose subdocument to avoid cast errors
  const existingVendor =
    typeof (userDoc.vendor as any)?.toObject === "function"
      ? (userDoc.vendor as any).toObject()
      : userDoc.vendor || {};

  const hasDocuments = documentKeys.length > 0;

  userDoc.vendor = {
    ...existingVendor,
    businessName,
    contactNumber: normalizeOptionalText(dto.contactNumber),
    sport: normalizeOptionalText(dto.sport),
    cityLocation: normalizeOptionalText(dto.cityLocation),
    photoUrl: photoKey,
    bio: description,
    onboarding: existingVendor.onboarding || { step: 0, completed: false },
    verification: hasDocuments
      ? {
          status: "pending",
          documentUrls: documentKeys,
          submittedAt: new Date(),
          reviewedAt: null,
          notes: null,
        }
      : existingVendor.verification || {
          status: "none",
          documentUrls: [],
          submittedAt: null,
          reviewedAt: null,
          notes: null,
        },
  };

  buildOnboardingState(userDoc.vendor, hasDocuments ? 2 : 1);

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
  const vendorRaw =
    typeof (doc.vendor as any)?.toObject === "function"
      ? (doc.vendor as any).toObject()
      : doc.vendor || {};
  const vendor = { ...vendorRaw } as any;
  const nextEmail = dto.email !== undefined ? normalizeEmail(dto.email) : null;
  let emailVerificationRequired = false;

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

  if (dto.phoneNumber !== undefined) {
    vendor.phoneNumber = normalizeOptionalText(dto.phoneNumber);
  }

  if (dto.category !== undefined) {
    vendor.category = normalizeOptionalText(dto.category);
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

  if (dto.email !== undefined) {
    if (!nextEmail) {
      throw new AppError(
        "email is required",
        422,
        ERRORS.VALIDATION_ERROR,
      );
    }

    if (nextEmail !== doc.email) {
      const existingUser = await UserModel.findOne({
        email: nextEmail,
        _id: { $ne: doc._id },
      })
        .select("_id")
        .lean();

      if (existingUser) {
        throw new AppError(
          "Email already in use",
          409,
          ERRORS.CONFLICT,
        );
      }

      const snapshot = captureEmailState(doc);
      const code = randomNumericCode(6);

      doc.email = nextEmail;
      doc.isEmailVerified = false;
      doc.refreshTokenHash = null;
      doc.emailVerification = {
        codeHash: sha256(code),
        expiresAt: otpExpiry(10),
        attempts: 0,
        lastSentAt: new Date(),
        resendCount: 0,
      };

      try {
        await sendOtpEmail({
          to: nextEmail,
          code,
          purpose: "verify_email",
        });
        emailVerificationRequired = true;
      } catch {
        await rollbackEmailState(doc, snapshot);
        throw new AppError(
          "Email delivery failed",
          502,
          "EMAIL_SEND_FAILED",
        );
      }
    }
  }

  buildOnboardingState(vendor, 1);

  doc.vendor = vendor;
  await doc.save();

  const profile = await formatVendorProfile(doc);
  return {
    ...profile,
    emailVerificationRequired,
    logoutRequired: emailVerificationRequired,
  };
}

export async function submitVendorDocuments(
  userId: string,
  dto: VendorDocumentDTO,
) {
  const doc = await getVendorById(userId);
  const vendorRaw =
    typeof (doc.vendor as any)?.toObject === "function"
      ? (doc.vendor as any).toObject()
      : doc.vendor || {};
  const vendor = { ...vendorRaw } as any;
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
