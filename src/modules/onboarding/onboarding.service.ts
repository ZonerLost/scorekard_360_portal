import mongoose from "mongoose";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError } from "../../middlewares/error.middleware";
import {
  belongsToUserKeyPrefix,
  isS3Key,
  resolveMediaUrl,
} from "../../shared/utils/media";
import { deleteObject } from "../../shared/utils/s3";
import {
  AthleteUserModel,
  ParentUserModel,
  UserModel,
} from "../users/user.model";
import type {
  AthleteAboutPayload,
  AthletePrivacyPayload,
  ParentAboutPayload,
} from "./onboarding.types";
import { parseDobAndValidate13Plus } from "./onboarding.utils";

type LinkRequestStatus = "requested" | "accepted" | "rejected" | "removed";

type ParentProfile = {
  fullName?: string | null;
  gender?: string | null;
  cityLocation?: string | null;
  photoUrl?: string | null;
  interests?: string[];
  onboarding?: {
    step?: number;
    completed?: boolean;
  };
  verification?: {
    status?: string;
    documentUrl?: string | null;
    submittedAt?: Date | null;
    reviewedAt?: Date | null;
    notes?: string | null;
  };
  linkedAthletes?: Array<mongoose.Types.ObjectId | string>;
  athleteRequests?: Array<{
    athleteId: mongoose.Types.ObjectId | string;
    status: LinkRequestStatus;
    createdAt?: Date;
  }>;
};

type AthleteProfile = {
  fullName?: string | null;
  gender?: string | null;
  cityLocation?: string | null;
  photoUrl?: string | null;
  dob?: Date | null;
  sport?: string | null;
  position?: string | null;
  privacy?: AthletePrivacyPayload;
  onboarding?: {
    step?: number;
    completed?: boolean;
  };
  verification?: {
    status?: string;
    documentUrl?: string | null;
    submittedAt?: Date | null;
    reviewedAt?: Date | null;
    notes?: string | null;
  };
  linkedParent?: mongoose.Types.ObjectId | string | null;
  parentRequests?: Array<{
    parentId: mongoose.Types.ObjectId | string;
    status: LinkRequestStatus;
    createdAt?: Date;
  }>;
};

type ParentDoc = mongoose.Document & {
  _id: mongoose.Types.ObjectId;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  parent: ParentProfile;
  save: () => Promise<ParentDoc>;
};

type AthleteDoc = mongoose.Document & {
  _id: mongoose.Types.ObjectId;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  athlete: AthleteProfile;
  save: () => Promise<AthleteDoc>;
};

type ParentLeanDoc = {
  _id: mongoose.Types.ObjectId | string;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  parent: ParentProfile;
};

type AthleteLeanDoc = {
  _id: mongoose.Types.ObjectId | string;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  athlete: AthleteProfile;
};

function nextOnboardingStep(currentStep: number | undefined, step: number) {
  return Math.max(currentStep ?? 0, step);
}

function requireS3Key(value: string, fieldName: string) {
  const normalized = String(value || "").trim();
  if (!isS3Key(normalized)) {
    throw new AppError(
      `${fieldName} must be a valid S3 key`,
      422,
      "VALIDATION_ERROR",
    );
  }
  return normalized;
}

function requireOwnedS3Key(
  value: string,
  fieldName: string,
  userId: string,
  folder: "avatars" | "documents",
) {
  const normalized = requireS3Key(value, fieldName);
  if (!belongsToUserKeyPrefix(normalized, userId, folder)) {
    throw new AppError(
      `${fieldName} must be inside ${folder}/users/${userId}/`,
      422,
      "VALIDATION_ERROR",
    );
  }
  return normalized;
}

async function cleanupOldOwnedKey(params: {
  oldKey: string | null | undefined;
  newKey: string;
  userId: string;
  folder: "avatars" | "documents";
}) {
  const oldKey = String(params.oldKey || "").trim();
  if (!oldKey) return;
  if (!isS3Key(oldKey)) return;
  if (oldKey === params.newKey) return;
  if (!belongsToUserKeyPrefix(oldKey, params.userId, params.folder)) return;

  try {
    await deleteObject({ bucket: env.AWS_S3_BUCKET, key: oldKey });
  } catch (err) {
    logger.warn(
      { err, key: oldKey, userId: params.userId, folder: params.folder },
      "Skipping old media cleanup after S3 delete error",
    );
  }
}

async function getParentById(userId: string): Promise<ParentDoc> {
  const parent = (await ParentUserModel.findById(userId)) as ParentDoc | null;
  if (!parent) throw new AppError("Parent not found", 404, "NOT_FOUND");
  return parent;
}

async function getAthleteById(userId: string): Promise<AthleteDoc> {
  const athlete = (await AthleteUserModel.findById(
    userId,
  )) as AthleteDoc | null;
  if (!athlete) throw new AppError("Athlete not found", 404, "NOT_FOUND");
  return athlete;
}

async function resolveMediaField(key: string | null | undefined) {
  const normalized = String(key || "").trim();
  if (!isS3Key(normalized)) {
    return { key: null, url: null };
  }

  const url = await resolveMediaUrl(normalized);
  return { key: normalized, url };
}

export async function parentAbout(userId: string, payload: ParentAboutPayload) {
  const u = await getParentById(userId);

  if (payload.photoUrl !== undefined) {
    const nextPhotoKey = requireOwnedS3Key(
      payload.photoUrl,
      "photoUrl",
      userId,
      "avatars",
    );
    await cleanupOldOwnedKey({
      oldKey: u.parent.photoUrl,
      newKey: nextPhotoKey,
      userId,
      folder: "avatars",
    });
    u.parent.photoUrl = nextPhotoKey;
  }

  u.parent.fullName = payload.fullName ?? u.parent.fullName;
  u.parent.gender = payload.gender ?? u.parent.gender;
  u.parent.cityLocation = payload.cityLocation ?? u.parent.cityLocation;

  u.displayName = u.parent.fullName || u.displayName;
  u.avatarUrl = u.parent.photoUrl || u.avatarUrl;

  u.parent.onboarding = u.parent.onboarding || {};
  u.parent.onboarding.step = nextOnboardingStep(u.parent.onboarding.step, 1);

  await u.save();
  return u;
}

export async function parentInterests(userId: string, interests: string[]) {
  const u = await getParentById(userId);

  u.parent.interests = Array.from(
    new Set(interests.map((x) => String(x).trim()).filter(Boolean)),
  );

  u.parent.onboarding = u.parent.onboarding || {};
  u.parent.onboarding.step = nextOnboardingStep(u.parent.onboarding.step, 2);

  await u.save();
  return u;
}

export async function parentRequestLinkAthlete(
  userId: string,
  athleteId: string,
) {
  const parent = await getParentById(userId);
  const athlete = await getAthleteById(athleteId);

  parent.parent.athleteRequests = parent.parent.athleteRequests || [];
  athlete.athlete.parentRequests = athlete.athlete.parentRequests || [];

  const already = parent.parent.athleteRequests.some(
    (r) =>
      String(r.athleteId) === String(athleteId) && r.status === "requested",
  );
  if (!already) {
    parent.parent.athleteRequests.push({ athleteId, status: "requested" });
  }

  const alreadyAth = athlete.athlete.parentRequests.some(
    (r) =>
      String(r.parentId) === String(parent._id) && r.status === "requested",
  );
  if (!alreadyAth) {
    athlete.athlete.parentRequests.push({
      parentId: parent._id,
      status: "requested",
    });
  }

  parent.parent.onboarding = parent.parent.onboarding || {};
  parent.parent.onboarding.step = nextOnboardingStep(
    parent.parent.onboarding.step,
    3,
  );

  await parent.save();
  await athlete.save();

  return { requested: true };
}

export async function athleteAcceptParentRequest(
  athleteId: string,
  parentId: string,
) {
  const athlete = await getAthleteById(athleteId);
  const parent = await getParentById(parentId);

  const reqA = athlete.athlete.parentRequests?.find(
    (r) => String(r.parentId) === String(parentId),
  );
  if (!reqA) throw new AppError("Request not found", 404, "NOT_FOUND");
  reqA.status = "accepted";

  const reqP = parent.parent.athleteRequests?.find(
    (r) => String(r.athleteId) === String(athleteId),
  );
  if (reqP) reqP.status = "accepted";

  athlete.athlete.linkedParent = parent._id;

  parent.parent.linkedAthletes = parent.parent.linkedAthletes || [];
  if (
    !parent.parent.linkedAthletes.some(
      (id) => String(id) === String(athlete._id),
    )
  ) {
    parent.parent.linkedAthletes.push(athlete._id);
  }

  await athlete.save();
  await parent.save();

  return { linked: true };
}

export async function parentUploadDocument(
  userId: string,
  documentUrl: string,
) {
  const u = await getParentById(userId);

  const nextDocumentKey = requireOwnedS3Key(
    documentUrl,
    "documentUrl",
    userId,
    "documents",
  );
  await cleanupOldOwnedKey({
    oldKey: u.parent.verification?.documentUrl,
    newKey: nextDocumentKey,
    userId,
    folder: "documents",
  });

  u.parent.verification = u.parent.verification || {};
  u.parent.verification.documentUrl = nextDocumentKey;
  u.parent.verification.status = "pending";
  u.parent.verification.submittedAt = new Date();

  u.parent.onboarding = u.parent.onboarding || {};
  u.parent.onboarding.step = nextOnboardingStep(u.parent.onboarding.step, 4);
  u.parent.onboarding.completed = true;

  await u.save();
  return { submitted: true, status: u.parent.verification.status };
}

export async function athleteAbout(
  userId: string,
  payload: AthleteAboutPayload,
) {
  const u = await getAthleteById(userId);

  if (payload.photoUrl !== undefined) {
    const nextPhotoKey = requireOwnedS3Key(
      payload.photoUrl,
      "photoUrl",
      userId,
      "avatars",
    );
    await cleanupOldOwnedKey({
      oldKey: u.athlete.photoUrl,
      newKey: nextPhotoKey,
      userId,
      folder: "avatars",
    });
    u.athlete.photoUrl = nextPhotoKey;
  }

  u.athlete.fullName = payload.fullName ?? u.athlete.fullName;
  u.athlete.gender = payload.gender ?? u.athlete.gender;
  u.athlete.cityLocation = payload.cityLocation ?? u.athlete.cityLocation;

  u.displayName = u.athlete.fullName || u.displayName;
  u.avatarUrl = u.athlete.photoUrl || u.avatarUrl;

  u.athlete.onboarding = u.athlete.onboarding || {};
  u.athlete.onboarding.step = nextOnboardingStep(u.athlete.onboarding.step, 1);

  await u.save();
  return u;
}

export async function athleteDob(userId: string, dobISO: string) {
  const u = await getAthleteById(userId);

  const dob = parseDobAndValidate13Plus(dobISO);
  u.athlete.dob = dob;

  u.athlete.onboarding = u.athlete.onboarding || {};
  u.athlete.onboarding.step = nextOnboardingStep(u.athlete.onboarding.step, 2);

  await u.save();
  return u;
}

export async function athleteSport(
  userId: string,
  sport: string,
  position?: string,
) {
  const u = await getAthleteById(userId);

  u.athlete.sport = sport;
  u.athlete.position = position ?? u.athlete.position;

  u.athlete.onboarding = u.athlete.onboarding || {};
  u.athlete.onboarding.step = nextOnboardingStep(u.athlete.onboarding.step, 3);

  await u.save();
  return u;
}

export async function athletePrivacy(
  userId: string,
  privacy: AthletePrivacyPayload,
) {
  const u = await getAthleteById(userId);

  u.athlete.privacy = { ...u.athlete.privacy, ...privacy };

  u.athlete.onboarding = u.athlete.onboarding || {};
  u.athlete.onboarding.step = nextOnboardingStep(u.athlete.onboarding.step, 4);

  await u.save();
  return u;
}

export async function athleteUploadDocument(
  userId: string,
  documentUrl: string,
) {
  const u = await getAthleteById(userId);

  const nextDocumentKey = requireOwnedS3Key(
    documentUrl,
    "documentUrl",
    userId,
    "documents",
  );
  await cleanupOldOwnedKey({
    oldKey: u.athlete.verification?.documentUrl,
    newKey: nextDocumentKey,
    userId,
    folder: "documents",
  });

  u.athlete.verification = u.athlete.verification || {};
  u.athlete.verification.documentUrl = nextDocumentKey;
  u.athlete.verification.status = "pending";
  u.athlete.verification.submittedAt = new Date();

  u.athlete.onboarding = u.athlete.onboarding || {};
  u.athlete.onboarding.step = nextOnboardingStep(u.athlete.onboarding.step, 5);
  u.athlete.onboarding.completed = true;

  await u.save();
  return { submitted: true, status: u.athlete.verification.status };
}

export async function parentMe(userId: string) {
  const u = (await ParentUserModel.findById(
    userId,
  ).lean()) as ParentLeanDoc | null;
  if (!u) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const photo = await resolveMediaField(u.parent?.photoUrl);
  const document = await resolveMediaField(u.parent?.verification?.documentUrl);

  return {
    id: String(u._id),
    email: u.email,
    role: u.role,
    displayName: u.displayName ?? null,
    avatarUrl: u.avatarUrl ?? null,
    parent: {
      ...(u.parent || {}),
      photo,
      document,
    },
  };
}

export async function athleteMe(userId: string) {
  const u = (await AthleteUserModel.findById(
    userId,
  ).lean()) as AthleteLeanDoc | null;
  if (!u) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  const photo = await resolveMediaField(u.athlete?.photoUrl);
  const document = await resolveMediaField(
    u.athlete?.verification?.documentUrl,
  );

  return {
    id: String(u._id),
    email: u.email,
    role: u.role,
    displayName: u.displayName ?? null,
    avatarUrl: u.avatarUrl ?? null,
    athlete: {
      ...(u.athlete || {}),
      photo,
      document,
    },
  };
}

/**
 * Invite athlete (under-13 flow support): create athlete with invited flag.
 */
export async function inviteAthlete(parentId: string, athleteEmail: string) {
  const parent = await getParentById(parentId);

  const existing = await UserModel.findOne({ email: athleteEmail }).lean();
  if (existing) {
    throw new AppError("User already exists with this email", 409, "CONFLICT");
  }

  const athlete = await AthleteUserModel.create({
    email: athleteEmail,
    role: "athlete",
    passwordHash: null,
    isEmailVerified: false,
    athlete: {
      invited: { isInvited: true, invitedByParentId: parent._id },
    },
  });

  return { invited: true, athleteId: String(athlete._id) };
}
