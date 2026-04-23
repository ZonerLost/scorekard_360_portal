import mongoose from "mongoose";
import { AppError } from "../../../middlewares/error.middleware";
import {
  AthleteUserModel,
  ParentUserModel,
  UserModel,
} from "../../users/user.model";
import { ProgramFollowModel } from "../../programs/programFollow.model";
import { resolveMediaField } from "../profiles.utils";
import { parseDobAndValidate13Plus } from "../../onboarding/onboarding.utils";
import type { AthletePrivacyDTO } from "../../onboarding/onboarding.types";
import { createNotification } from "../../notifications/notifications.service";

function asId(x: any) {
  return String(x);
}

async function getAthleteDoc(athleteId: string) {
  const doc = await AthleteUserModel.findById(athleteId);
  if (!doc) throw new AppError("Athlete not found", 404, "NOT_FOUND");
  return doc as any;
}

async function getParentLean(parentId: string) {
  const doc = await ParentUserModel.findById(parentId).lean();
  if (!doc) throw new AppError("Parent not found", 404, "NOT_FOUND");
  return doc as any;
}

export async function getMyAthleteProfile(athleteId: string) {
  const athlete = (await AthleteUserModel.findById(athleteId).lean()) as any;
  if (!athlete) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  const [photo, document, followingCount] = await Promise.all([
    resolveMediaField(athlete.athlete?.photoUrl),
    resolveMediaField(athlete.athlete?.verification?.documentUrl),
    ProgramFollowModel.countDocuments({ userId: athlete._id }),
  ]);

  // If you have ReviewModel, replace this with real count:
  const totalReviews = 0;

  return {
    id: asId(athlete._id),
    email: athlete.email,
    role: athlete.role,
    displayName: athlete.displayName ?? null,
    avatarUrl: athlete.avatarUrl ?? null,
    stats: { totalReviews, followingPrograms: followingCount },
    athlete: {
      ...(athlete.athlete || {}),
      photo,
      document,
    },
  };
}

export async function updateMyAthleteProfile(athleteId: string, payload: any) {
  const athlete = await getAthleteDoc(athleteId);

  athlete.athlete = athlete.athlete || {};

  if (payload.fullName !== undefined)
    athlete.athlete.fullName = payload.fullName;
  if (payload.bio !== undefined) athlete.athlete.bio = payload.bio;
  if (payload.gender !== undefined) athlete.athlete.gender = payload.gender;
  if (payload.cityLocation !== undefined)
    athlete.athlete.cityLocation = payload.cityLocation;
  if (payload.photoUrl !== undefined)
    athlete.athlete.photoUrl = payload.photoUrl;

  if (payload.dob !== undefined) {
    athlete.athlete.dob = payload.dob
      ? parseDobAndValidate13Plus(payload.dob)
      : null;
  }
  if (payload.sport !== undefined) athlete.athlete.sport = payload.sport;
  if (payload.position !== undefined)
    athlete.athlete.position = payload.position;
  if (payload.achievementsText !== undefined)
    athlete.athlete.achievementsText = payload.achievementsText;

  // keep displayName/avatarUrl synced
  athlete.displayName = athlete.athlete.fullName || athlete.displayName;
  athlete.avatarUrl = athlete.athlete.photoUrl || athlete.avatarUrl;

  await athlete.save();
  return { updated: true };
}

export async function getLinkedParentState(athleteId: string) {
  const athlete = (await AthleteUserModel.findById(athleteId).lean()) as any;
  if (!athlete) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  const linkedParentId = athlete.athlete?.linkedParent
    ? asId(athlete.athlete.linkedParent)
    : null;

  const [linkedParent, requests] = await Promise.all([
    linkedParentId ? getParentLean(linkedParentId) : null,
    Promise.resolve(athlete.athlete?.parentRequests || []),
  ]);

  const mappedLinkedParent = linkedParent
    ? {
        id: asId(linkedParent._id),
        displayName:
          linkedParent.displayName ?? linkedParent.parent?.fullName ?? null,
        photo: await resolveMediaField(linkedParent.parent?.photoUrl),
        role: "parent",
      }
    : null;

  return {
    linkedParent: mappedLinkedParent,
    requests: (requests || []).map((r: any) => ({
      parentId: asId(r.parentId),
      status: r.status,
      createdAt: r.createdAt ?? null,
    })),
  };
}

export async function rejectParentRequest(athleteId: string, parentId: string) {
  const athlete = await getAthleteDoc(athleteId);
  const parent = await ParentUserModel.findById(parentId);
  if (!parent) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const reqA = athlete.athlete?.parentRequests?.find(
    (r: any) => asId(r.parentId) === parentId,
  );
  if (!reqA) throw new AppError("Request not found", 404, "NOT_FOUND");
  reqA.status = "rejected";

  const reqP = parent.parent?.athleteRequests?.find(
    (r: any) => asId(r.athleteId) === asId(athlete._id),
  );
  if (reqP) reqP.status = "rejected";

  await athlete.save();
  await (parent as any).save();

  return { rejected: true };
}

export async function removeLinkedParent(athleteId: string) {
  const athlete = await getAthleteDoc(athleteId);
  const parentId = athlete.athlete?.linkedParent
    ? asId(athlete.athlete.linkedParent)
    : null;
  if (!parentId) return { removed: false, reason: "no_linked_parent" };

  const parent = await ParentUserModel.findById(parentId);
  if (!parent) {
    athlete.athlete.linkedParent = null;
    await athlete.save();
    return { removed: true };
  }

  // unlink both sides
  athlete.athlete.linkedParent = null;

  parent.parent.linkedAthletes = (parent.parent.linkedAthletes || []).filter(
    (id: any) => asId(id) !== asId(athlete._id),
  );

  // mark requests as removed for history
  const reqA = athlete.athlete.parentRequests?.find(
    (r: any) => asId(r.parentId) === parentId,
  );
  if (reqA) reqA.status = "removed";
  const reqP = parent.parent.athleteRequests?.find(
    (r: any) => asId(r.athleteId) === asId(athlete._id),
  );
  if (reqP) reqP.status = "removed";

  await athlete.save();
  await (parent as any).save();

  return { removed: true };
}

export async function requestLinkParent(athleteId: string, parentId: string) {
  const athlete = await getAthleteDoc(athleteId);
  const parent = await ParentUserModel.findById(parentId);
  if (!parent || (parent as any).role !== "parent") {
    throw new AppError("Parent not found", 404, "NOT_FOUND");
  }

  // Already linked to a parent
  if (athlete.athlete?.linkedParent) {
    throw new AppError("Already linked to a parent", 409);
  }

  athlete.athlete = athlete.athlete || {};
  athlete.athlete.parentRequests = athlete.athlete.parentRequests || [];
  (parent as any).parent = (parent as any).parent || {};
  (parent as any).parent.athleteRequests =
    (parent as any).parent.athleteRequests || [];

  // Skip if duplicate pending request
  const existingA = athlete.athlete.parentRequests.find(
    (r: any) => asId(r.parentId) === parentId && r.status === "requested",
  );
  if (existingA) return { requested: true, parentId };

  athlete.athlete.parentRequests.push({
    parentId: new mongoose.Types.ObjectId(parentId),
    status: "requested",
    createdAt: new Date(),
  });

  const existingP = (parent as any).parent.athleteRequests.find(
    (r: any) => asId(r.athleteId) === asId(athlete._id) && r.status === "requested",
  );
  if (!existingP) {
    (parent as any).parent.athleteRequests.push({
      athleteId: athlete._id,
      status: "requested",
      createdAt: new Date(),
    });
  }

  await athlete.save();
  await (parent as any).save();

  // Notify parent
  createNotification({
    userId: parentId,
    type: "link_request",
    title: "Athlete Link Request",
    message: "An athlete has requested to link with your parent account.",
    entityType: "user",
    entityId: asId(athlete._id),
  }).catch(() => {});

  return { requested: true, parentId };
}

export async function listFollowingPrograms(
  userId: string,
  page = 1,
  limit = 20,
) {
  const skip = (page - 1) * limit;

  const [rows, total] = await Promise.all([
    ProgramFollowModel.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ProgramFollowModel.countDocuments({ userId }),
  ]);

  return {
    page,
    limit,
    total,
    items: rows.map((r: any) => ({
      programId: asId(r.programId),
      followedAt: r.createdAt,
    })),
  };
}

export async function followProgram(userId: string, programId: string) {
  try {
    await ProgramFollowModel.create({ userId, programId });
  } catch (e: any) {
    // duplicate => already following
  }
  return { following: true };
}

export async function unfollowProgram(userId: string, programId: string) {
  await ProgramFollowModel.deleteOne({ userId, programId });
  return { following: false };
}
