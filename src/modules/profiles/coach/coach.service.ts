import mongoose from "mongoose";
import { AppError } from "../../../middlewares/error.middleware";
import { CoachUserModel } from "../../users/user.model";
import {
  isS3Key,
  resolveMediaUrl,
  belongsToUserKeyPrefix,
} from "../../../shared/utils/media";
import { deleteObject } from "../../../shared/utils/s3";
import { env } from "../../../config/env";
import { logger } from "../../../config/logger";
import type { CoachAboutDTO, CoachSportsDTO } from "./coach.types";
import Program from "../../programs/program.model";

type CoachDoc = {
  _id: any;
  email: string;
  role: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  coach: {
    fullName?: string | null;
    gender?: string | null;
    cityLocation?: string | null;
    photoUrl?: string | null;
    bio?: string | null;
    sports?: string[];
    specializations?: string[];
    experienceYears?: number;
    certifications?: string[];
    currentTeams?: string[];
    achievements?: string[];
    onboarding?: { step?: number; completed?: boolean };
  };
  save: () => Promise<CoachDoc>;
};

async function getCoachById(userId: string): Promise<CoachDoc> {
  const doc = (await CoachUserModel.findById(userId)) as CoachDoc | null;
  if (!doc) throw new AppError("Coach not found", 404, "NOT_FOUND");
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
    logger.warn({ err, key: old }, "Skipping old coach photo cleanup");
  }
}

async function formatProfile(doc: CoachDoc) {
  const coach = doc.coach || {};
  const photoKey = String(coach.photoUrl || "").trim() || null;
  const step = coach.onboarding?.step ?? 0;
  const completed = !!coach.onboarding?.completed;
  const photoUrl = photoKey ? await resolveMediaUrl(photoKey) : "";

  return {
    id: String(doc._id),
    email: doc.email || "",
    role: doc.role,
    fullName: coach.fullName ?? null,
    gender: coach.gender ?? null,
    cityLocation: coach.cityLocation ?? null,
    bio: coach.bio ?? null,
    photo: { key: photoKey, url: photoUrl },
    photoUrl,
    sports: (coach as any).sports ?? [],
    specializations: (coach as any).specializations ?? [],
    experienceYears: (coach as any).experienceYears ?? 0,
    certifications: (coach as any).certifications ?? [],
    currentTeams: (coach as any).currentTeams ?? [],
    achievements: (coach as any).achievements ?? [],
    onboarding: { step, completed },
  };
}

export async function getCoachProfile(userId: string) {
  const doc = await getCoachById(userId);
  return formatProfile(doc);
}

export async function updateCoachAbout(userId: string, dto: CoachAboutDTO) {
  const doc = await getCoachById(userId);
  const coach = (doc.coach || {}) as any;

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
    await cleanupOldPhoto(coach.photoUrl, nextKey, userId);
    coach.photoUrl = nextKey;
    doc.avatarUrl = nextKey;
  }

  if (dto.fullName !== undefined) {
    coach.fullName = dto.fullName;
    doc.displayName = dto.fullName || doc.displayName;
  }
  if (dto.gender !== undefined) coach.gender = dto.gender;
  if (dto.cityLocation !== undefined) coach.cityLocation = dto.cityLocation;
  if (dto.bio !== undefined) coach.bio = dto.bio;

  const currentStep = coach.onboarding?.step ?? 0;
  coach.onboarding = {
    step: Math.max(currentStep, 1),
    completed: coach.onboarding?.completed ?? false,
  };

  doc.coach = coach;
  await doc.save();
  return formatProfile(doc);
}

export async function updateCoachSports(userId: string, dto: CoachSportsDTO) {
  const doc = await getCoachById(userId);
  const coach = (doc.coach || {}) as any;

  if (dto.sports !== undefined) coach.sports = dto.sports;
  if (dto.specializations !== undefined) coach.specializations = dto.specializations;
  if (dto.experienceYears !== undefined) coach.experienceYears = dto.experienceYears;
  if (dto.certifications !== undefined) coach.certifications = dto.certifications;
  if (dto.currentTeams !== undefined) coach.currentTeams = dto.currentTeams;
  if (dto.achievements !== undefined) coach.achievements = dto.achievements;

  const currentStep = coach.onboarding?.step ?? 0;
  const allFilled = !!(
    coach.fullName &&
    (coach.sports?.length || coach.specializations?.length)
  );
  coach.onboarding = {
    step: Math.max(currentStep, 2),
    completed: allFilled,
  };

  doc.coach = coach;
  await doc.save();
  return formatProfile(doc);
}

export async function listMyPrograms(userId: string) {
  const coach = await getCoachById(userId);

  const clauses: any[] = [
    { "headCoach.userId": new mongoose.Types.ObjectId(userId) },
  ];
  if (coach.email) {
    const escaped = coach.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    clauses.push({ "headCoach.email": new RegExp(`^${escaped}$`, "i") });
  }

  const programs = await Program.find({ $or: clauses })
    .sort({ updatedAt: -1 })
    .select({
      name: 1,
      type: 1,
      programType: 1,
      sports: 1,
      sport: 1,
      ageGroups: 1,
      status: 1,
      city: 1,
      state: 1,
      addressLine: 1,
      coverKey: 1,
      heroImageKey: 1,
      ratingAgg: 1,
      ratingAvg: 1,
    })
    .lean();

  const items = await Promise.all(
    programs.map(async (p: any) => {
      const coverKey =
        String(p.coverKey || p.heroImageKey || "").trim() || null;
      const coverUrl = coverKey ? await resolveMediaUrl(coverKey) : "";
      const sports =
        Array.isArray(p.sports) && p.sports.length
          ? p.sports
          : p.sport
            ? [p.sport]
            : [];

      return {
        id: String(p._id),
        name: p.name || "",
        type: p.type || p.programType || "",
        sports,
        ageGroups: p.ageGroups || [],
        status: p.status || "draft",
        city: p.city || "",
        state: p.state || "",
        cover: { key: coverKey, url: coverUrl },
        rating: Number(p.ratingAgg?.overallAvg ?? p.ratingAvg ?? 0),
      };
    }),
  );

  return { items };
}