import mongoose from "mongoose";
import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError } from "../../middlewares/error.middleware";
import {
  belongsToUserKeyPrefix,
  coerceToS3Key,
  isS3Key,
  resolveMediaUrl,
} from "../../shared/utils/media";
import { randomToken, sha256 } from "../../shared/utils/crypto";
import { deleteObject } from "../../shared/utils/s3";
import { sendInviteAthleteEmail } from "../../shared/services/email/email.service";
import {
  AthleteUserModel,
  ParentUserModel,
  UserModel,
} from "../users/user.model";
import type {
  AboutDTO,
  AcceptParentDTO,
  AthleteAboutDTO,
  AthleteDobDTO,
  AthletePrivacyDTO,
  AthleteSportDTO,
  DocumentDTO,
  InviteAthleteDTO,
  ParentAboutDTO,
  ParentInterestsDTO,
  RequestLinkAthleteDTO,
} from "./onboarding.types";
import { parseDobAndValidate13Plus } from "./onboarding.utils";
import {
  createNotification,
  createNotificationForAdmins,
} from "../notifications/notifications.service";

type LinkRequestStatus = "requested" | "accepted" | "rejected" | "removed";

type OnboardingProgress = {
  step?: number;
  completed?: boolean;
};

type VerificationState = {
  status?: string;
  documentUrl?: string | null;
  submittedAt?: Date | null;
  reviewedAt?: Date | null;
  notes?: string | null;
};

type AboutProfile = {
  fullName?: string | null;
  gender?: string | null;
  cityLocation?: string | null;
  photoUrl?: string | null;
  onboarding?: OnboardingProgress;
};

type ParentProfile = AboutProfile & {
  interests?: string[];
  verification?: VerificationState;
  linkedAthletes?: Array<mongoose.Types.ObjectId | string>;
  athleteRequests?: Array<{
    athleteId: mongoose.Types.ObjectId | string;
    status: LinkRequestStatus;
    createdAt?: Date;
  }>;
};

type AthleteProfile = AboutProfile & {
  dob?: Date | null;
  sport?: string | null;
  position?: string | null;
  privacy?: AthletePrivacyDTO;
  verification?: VerificationState;
  linkedParent?: mongoose.Types.ObjectId | string | null;
  parentRequests?: Array<{
    parentId: mongoose.Types.ObjectId | string;
    status: LinkRequestStatus;
    createdAt?: Date;
  }>;
};

function buildNotificationActorLabel(doc: any, roleLabel: string) {
  return String(
    doc?.parent?.fullName ||
      doc?.athlete?.fullName ||
      doc?.displayName ||
      doc?.email ||
      roleLabel,
  ).trim();
}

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

function markOnboardingStep(
  profile: { onboarding?: OnboardingProgress },
  step: number,
  completed = false,
) {
  profile.onboarding = profile.onboarding || {};
  profile.onboarding.step = nextOnboardingStep(profile.onboarding.step, step);

  if (completed) {
    profile.onboarding.completed = true;
  }

  return {
    step: profile.onboarding.step || step,
    completed: !!profile.onboarding.completed,
  };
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

function buildInviteUrl(token: string) {
  const base = String(env.APP_WEB_URL || "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
  return `${base}/accept-invite?token=${encodeURIComponent(token)}`;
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

async function applyAboutUpdate(params: {
  userId: string;
  payload: AboutDTO;
  profile: AboutProfile;
  doc: { displayName?: string | null; avatarUrl?: string | null };
  step: number;
}) {
  if (params.payload.photoUrl !== undefined) {
    const nextPhotoKey = requireOwnedS3Key(
      coerceToS3Key(params.payload.photoUrl),
      "photoUrl",
      params.userId,
      "avatars",
    );

    await cleanupOldOwnedKey({
      oldKey: params.profile.photoUrl,
      newKey: nextPhotoKey,
      userId: params.userId,
      folder: "avatars",
    });

    params.profile.photoUrl = nextPhotoKey;
  }

  params.profile.fullName = params.payload.fullName ?? params.profile.fullName;
  params.profile.gender = params.payload.gender ?? params.profile.gender;
  params.profile.cityLocation =
    params.payload.cityLocation ?? params.profile.cityLocation;

  params.doc.displayName = params.profile.fullName || params.doc.displayName;
  params.doc.avatarUrl = params.profile.photoUrl || params.doc.avatarUrl;

  const onboarding = markOnboardingStep(params.profile, params.step);

  return {
    fullName: params.profile.fullName ?? null,
    gender: params.profile.gender ?? null,
    cityLocation: params.profile.cityLocation ?? null,
    photoUrl: params.profile.photoUrl ?? null,
    onboarding,
  };
}

async function applyDocumentSubmission(params: {
  userId: string;
  documentUrl: string;
  profile: {
    verification?: VerificationState;
    onboarding?: OnboardingProgress;
  };
  step: number;
}) {
  const nextDocumentKey = requireOwnedS3Key(
    coerceToS3Key(params.documentUrl),
    "documentUrl",
    params.userId,
    "documents",
  );

  await cleanupOldOwnedKey({
    oldKey: params.profile.verification?.documentUrl,
    newKey: nextDocumentKey,
    userId: params.userId,
    folder: "documents",
  });

  params.profile.verification = params.profile.verification || {};
  params.profile.verification.documentUrl = nextDocumentKey;
  params.profile.verification.status = "pending";
  params.profile.verification.submittedAt = new Date();

  const onboarding = markOnboardingStep(params.profile, params.step, true);

  return {
    submitted: true,
    status: params.profile.verification.status,
    documentUrl: params.profile.verification.documentUrl,
    onboarding,
  };
}

export async function updateParentAbout(userId: string, dto: ParentAboutDTO) {
  const parent = await getParentById(userId);

  const parentAbout = await applyAboutUpdate({
    userId,
    payload: dto,
    profile: parent.parent,
    doc: parent,
    step: 1,
  });

  await parent.save();

  return {
    updated: true,
    parent: parentAbout,
  };
}

export async function updateParentInterests(
  userId: string,
  dto: ParentInterestsDTO,
) {
  const parent = await getParentById(userId);

  parent.parent.interests = Array.from(
    new Set(
      (dto.interests || [])
        .map((value) => String(value).trim())
        .filter(Boolean),
    ),
  );

  const onboarding = markOnboardingStep(parent.parent, 2);

  await parent.save();

  return {
    updated: true,
    interests: parent.parent.interests,
    onboarding,
  };
}

export async function requestLinkAthlete(
  userId: string,
  dto: RequestLinkAthleteDTO,
) {
  const parent = await getParentById(userId);
  const athlete = await getAthleteById(dto.athleteId);

  parent.parent.athleteRequests = parent.parent.athleteRequests || [];
  athlete.athlete.parentRequests = athlete.athlete.parentRequests || [];

  const already = parent.parent.athleteRequests.some(
    (request) =>
      String(request.athleteId) === String(dto.athleteId) &&
      request.status === "requested",
  );

  if (!already) {
    parent.parent.athleteRequests.push({
      athleteId: dto.athleteId,
      status: "requested",
    });
  }

  const alreadyAthleteSide = athlete.athlete.parentRequests.some(
    (request) =>
      String(request.parentId) === String(parent._id) &&
      request.status === "requested",
  );

  if (!alreadyAthleteSide) {
    athlete.athlete.parentRequests.push({
      parentId: parent._id,
      status: "requested",
    });
  }

  const onboarding = markOnboardingStep(parent.parent, 3);

  await parent.save();
  await athlete.save();

  createNotification({
    userId: String(athlete._id),
    type: "link_request",
    title: "New link request",
    message: "A parent has requested to link with your athlete account.",
    entityType: "user",
    entityId: String(parent._id),
  }).catch(() => null);

  return {
    requested: true,
    athleteId: dto.athleteId,
    onboarding,
  };
}

export async function acceptParentRequest(
  athleteId: string,
  dto: AcceptParentDTO,
) {
  const athlete = await getAthleteById(athleteId);
  const parent = await getParentById(dto.parentId);

  const athleteRequest = athlete.athlete.parentRequests?.find(
    (request) => String(request.parentId) === String(dto.parentId),
  );
  if (!athleteRequest) {
    throw new AppError("Request not found", 404, "NOT_FOUND");
  }

  athleteRequest.status = "accepted";

  const parentRequest = parent.parent.athleteRequests?.find(
    (request) => String(request.athleteId) === String(athleteId),
  );

  if (parentRequest) {
    parentRequest.status = "accepted";
  }

  athlete.athlete.linkedParent = parent._id;

  parent.parent.linkedAthletes = parent.parent.linkedAthletes || [];
  const alreadyLinked = parent.parent.linkedAthletes.some(
    (id) => String(id) === String(athlete._id),
  );

  if (!alreadyLinked) {
    parent.parent.linkedAthletes.push(athlete._id);
  }

  await athlete.save();
  await parent.save();

  createNotification({
    userId: String(parent._id),
    type: "link_accepted",
    title: "Link request accepted",
    message: "Your athlete link request has been accepted.",
    entityType: "user",
    entityId: String(athlete._id),
  }).catch(() => null);

  return {
    linked: true,
    parentId: String(parent._id),
    athleteId: String(athlete._id),
  };
}

export async function submitParentDocument(userId: string, dto: DocumentDTO) {
  const parent = await getParentById(userId);

  const submission = await applyDocumentSubmission({
    userId,
    documentUrl: dto.documentUrl,
    profile: parent.parent,
    step: 4,
  });

  await parent.save();

  createNotificationForAdmins({
    type: "verification_requested",
    title: "New verification request",
    message: `${buildNotificationActorLabel(parent, "Parent user")} submitted verification documents as a parent.`,
    entityType: "user",
    entityId: String(parent._id),
    meta: {
      role: "parent",
      status: "pending",
    },
  }).catch(() => null);

  return submission;
}

export async function updateAthleteAbout(userId: string, dto: AthleteAboutDTO) {
  const athlete = await getAthleteById(userId);

  const athleteAbout = await applyAboutUpdate({
    userId,
    payload: dto,
    profile: athlete.athlete,
    doc: athlete,
    step: 1,
  });

  await athlete.save();

  return {
    updated: true,
    athlete: athleteAbout,
  };
}

export async function updateAthleteDob(userId: string, dto: AthleteDobDTO) {
  const athlete = await getAthleteById(userId);

  const dob = parseDobAndValidate13Plus(dto.dob);
  athlete.athlete.dob = dob;

  const onboarding = markOnboardingStep(athlete.athlete, 2);

  await athlete.save();

  return {
    updated: true,
    dob,
    onboarding,
  };
}

export async function updateAthleteSport(userId: string, dto: AthleteSportDTO) {
  const athlete = await getAthleteById(userId);

  athlete.athlete.sport = dto.sport;
  athlete.athlete.position = dto.position ?? athlete.athlete.position;

  const onboarding = markOnboardingStep(athlete.athlete, 3);

  await athlete.save();

  return {
    updated: true,
    sport: athlete.athlete.sport,
    position: athlete.athlete.position,
    onboarding,
  };
}

export async function updateAthletePrivacy(
  userId: string,
  dto: AthletePrivacyDTO,
) {
  const athlete = await getAthleteById(userId);

  athlete.athlete.privacy = {
    ...(athlete.athlete.privacy || {}),
    ...dto,
  };

  const onboarding = markOnboardingStep(athlete.athlete, 4);

  await athlete.save();

  return {
    updated: true,
    privacy: athlete.athlete.privacy,
    onboarding,
  };
}

export async function submitAthleteDocument(userId: string, dto: DocumentDTO) {
  const athlete = await getAthleteById(userId);

  const submission = await applyDocumentSubmission({
    userId,
    documentUrl: dto.documentUrl,
    profile: athlete.athlete,
    step: 5,
  });

  await athlete.save();

  createNotificationForAdmins({
    type: "verification_requested",
    title: "New verification request",
    message: `${buildNotificationActorLabel(athlete, "Athlete user")} submitted verification documents as an athlete.`,
    entityType: "user",
    entityId: String(athlete._id),
    meta: {
      role: "athlete",
      status: "pending",
    },
  }).catch(() => null);

  return submission;
}

export async function getParentProfile(userId: string) {
  const user = (await ParentUserModel.findById(
    userId,
  ).lean()) as ParentLeanDoc | null;
  if (!user) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const photo = await resolveMediaField(user.parent?.photoUrl);
  const document = await resolveMediaField(
    user.parent?.verification?.documentUrl,
  );

  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
    parent: {
      ...(user.parent || {}),
      photo,
      document,
    },
  };
}

export async function getAthleteProfile(userId: string) {
  const user = (await AthleteUserModel.findById(
    userId,
  ).lean()) as AthleteLeanDoc | null;
  if (!user) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  const photo = await resolveMediaField(user.athlete?.photoUrl);
  const document = await resolveMediaField(
    user.athlete?.verification?.documentUrl,
  );

  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
    displayName: user.displayName ?? null,
    avatarUrl: user.avatarUrl ?? null,
    athlete: {
      ...(user.athlete || {}),
      photo,
      document,
    },
  };
}

export async function inviteAthlete(parentId: string, dto: InviteAthleteDTO) {
  const parent = await getParentById(parentId);

  const email = String(dto.email || "")
    .trim()
    .toLowerCase();

  const existing = await UserModel.findOne({ email });

  let athlete: any = null;
  if (existing) {
    const isPendingInvite =
      existing.role === "athlete" &&
      !existing.passwordHash &&
      !!(existing as any)?.athlete?.invited?.isInvited;

    if (!isPendingInvite) {
      throw new AppError("User already exists with this email", 409, "CONFLICT");
    }

    athlete = await AthleteUserModel.findById(existing._id);
    if (!athlete) {
      throw new AppError("Invited athlete not found", 404, "NOT_FOUND");
    }
  } else {
    athlete = await AthleteUserModel.create({
      email,
      role: "athlete",
      passwordHash: null,
      isEmailVerified: false,
      athlete: {
        invited: { isInvited: true, invitedByParentId: parent._id },
      },
    });
  }

  athlete.athlete = athlete.athlete || {};
  athlete.athlete.invited = athlete.athlete.invited || {};

  const previousInviteState = {
    inviteTokenHash: athlete.athlete.invited.inviteTokenHash ?? null,
    inviteExpiresAt: athlete.athlete.invited.inviteExpiresAt ?? null,
    invitedAt: athlete.athlete.invited.invitedAt ?? null,
    invitedByParentId: athlete.athlete.invited.invitedByParentId ?? null,
    isInvited: athlete.athlete.invited.isInvited ?? false,
  };

  const token = randomToken(32);
  const inviteTokenHash = sha256(token);
  const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  athlete.athlete.invited.isInvited = true;
  athlete.athlete.invited.invitedByParentId = parent._id;
  athlete.athlete.invited.inviteTokenHash = inviteTokenHash;
  athlete.athlete.invited.inviteExpiresAt = inviteExpiresAt;
  athlete.athlete.invited.invitedAt = new Date();

  await athlete.save();

  try {
    await sendInviteAthleteEmail({
      to: email,
      inviteUrl: buildInviteUrl(token),
      invitedByName: parent.parent?.fullName || parent.displayName || null,
    });
  } catch {
    athlete.athlete.invited.inviteTokenHash = previousInviteState.inviteTokenHash;
    athlete.athlete.invited.inviteExpiresAt = previousInviteState.inviteExpiresAt;
    athlete.athlete.invited.invitedAt = previousInviteState.invitedAt;
    athlete.athlete.invited.invitedByParentId =
      previousInviteState.invitedByParentId;
    athlete.athlete.invited.isInvited = previousInviteState.isInvited;

    await athlete.save();
    throw new AppError("Email delivery failed", 502, "EMAIL_SEND_FAILED");
  }

  return {
    invited: true,
    athleteId: String(athlete._id),
  };
}
