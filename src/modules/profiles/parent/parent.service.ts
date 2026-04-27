import { AppError } from "../../../middlewares/error.middleware";
import { AthleteUserModel, ParentUserModel } from "../../users/user.model";
import { ProgramFollowModel } from "../../programs/programFollow.model";
import { resolveMediaField } from "../profiles.utils";
import { parseDobAndValidate13Plus } from "../../onboarding/onboarding.utils";
import { createNotification } from "../../notifications/notifications.service";

function asId(x: any) {
  return String(x);
}

async function getParentDoc(parentId: string) {
  const doc = await ParentUserModel.findById(parentId);
  if (!doc) throw new AppError("Parent not found", 404, "NOT_FOUND");
  return doc as any;
}

async function getAthleteDoc(athleteId: string) {
  const doc = await AthleteUserModel.findById(athleteId);
  if (!doc) throw new AppError("Athlete not found", 404, "NOT_FOUND");
  return doc as any;
}

function ensureLinked(parentDoc: any, athleteId: string) {
  const linked = (parentDoc.parent?.linkedAthletes || []).some(
    (id: any) => asId(id) === athleteId,
  );
  if (!linked)
    throw new AppError(
      "Athlete is not linked to this parent",
      403,
      "FORBIDDEN",
    );
}

export async function getMyParentProfile(parentId: string) {
  const parent = (await ParentUserModel.findById(parentId).lean()) as any;
  if (!parent) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const [photo, document, followingCount] = await Promise.all([
    resolveMediaField(parent.parent?.photoUrl),
    resolveMediaField(parent.parent?.verification?.documentUrl),
    ProgramFollowModel.countDocuments({ userId: parent._id }),
  ]);

  const totalReviews = 0;

  return {
    id: asId(parent._id),
    email: parent.email,
    role: parent.role,
    displayName: parent.displayName ?? null,
    avatarUrl: parent.avatarUrl ?? null,
    stats: { totalReviews, followingPrograms: followingCount },
    parent: {
      ...(parent.parent || {}),
      photo,
      document,
    },
  };
}

export async function updateMyParentProfile(parentId: string, payload: any) {
  const parent = await getParentDoc(parentId);
  parent.parent = parent.parent || {};

  if (payload.fullName !== undefined) parent.parent.fullName = payload.fullName;
  if (payload.bio !== undefined) parent.parent.bio = payload.bio;
  if (payload.gender !== undefined) parent.parent.gender = payload.gender;
  if (payload.cityLocation !== undefined)
    parent.parent.cityLocation = payload.cityLocation;
  if (payload.photoUrl !== undefined) parent.parent.photoUrl = payload.photoUrl;
  if (payload.sportInterests !== undefined) {
    parent.parent.sportInterests = Array.from(
      new Set(
        (payload.sportInterests || [])
          .map((v: any) => String(v).trim())
          .filter(Boolean),
      ),
    );
  }

  parent.displayName = parent.parent.fullName || parent.displayName;
  parent.avatarUrl = parent.parent.photoUrl || parent.avatarUrl;

  await parent.save();
  return { updated: true };
}

export async function listLinkedAthletes(parentId: string) {
  const parent = (await ParentUserModel.findById(parentId).lean()) as any;
  if (!parent) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const ids = (parent.parent?.linkedAthletes || []).map((x: any) => asId(x));
  if (!ids.length) return { items: [] };

  const athletes = (await AthleteUserModel.find({ _id: { $in: ids } })
    .select({ email: 1, displayName: 1, athlete: 1 })
    .lean()) as any[];

  const items = await Promise.all(
    athletes.map(async (a) => ({
      id: asId(a._id),
      role: "athlete",
      displayName: a.displayName ?? a.athlete?.fullName ?? null,
      photo: await resolveMediaField(a.athlete?.photoUrl),
      requestStatus:
        parent.parent?.athleteRequests?.find(
          (r: any) => asId(r.athleteId) === asId(a._id),
        )?.status ?? "accepted",
    })),
  );

  return { items };
}

export async function searchAthletes(parentId: string, q: string) {
  const query = String(q || "").trim();
  const rx = query
    ? new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
    : null;

  const filter: any = { role: "athlete" };
  if (rx) {
    filter.$or = [
      { email: rx },
      { displayName: rx },
      { "athlete.fullName": rx },
    ];
  }

  const rows = (await AthleteUserModel.find(filter)
    .select({ email: 1, displayName: 1, athlete: 1 })
    .sort({ displayName: 1 })
    .limit(20)
    .lean()) as any[];

  // Fetch parent's request list and the parent's own id for linked checks
  const parent = (await ParentUserModel.findById(parentId)
    .select({ parent: 1 })
    .lean()) as any;
  const reqs = parent?.parent?.athleteRequests || [];

  const items = await Promise.all(
    rows.map(async (a) => {
      const linkedParentId = a.athlete?.linkedParent
        ? asId(a.athlete.linkedParent)
        : null;

      // Athlete is linked to THIS parent (accepted), a different parent, or nobody
      const isLinkedToThisParent = linkedParentId === parentId;
      const isLinkedToAnotherParent =
        !!linkedParentId && !isLinkedToThisParent;

      const reqStatus =
        reqs.find((r: any) => asId(r.athleteId) === asId(a._id))?.status ??
        "none";

      // If linked to this parent, always surface as "accepted" regardless of
      // what the requests array says (handles edge cases from admin overrides).
      const status = isLinkedToThisParent ? "accepted" : reqStatus;

      return {
        id: asId(a._id),
        email: a.email,
        displayName: a.displayName ?? a.athlete?.fullName ?? null,
        photo: await resolveMediaField(a.athlete?.photoUrl),
        status,
        isLinkedToAnotherParent,
      };
    }),
  );

  return { items };
}

export async function removeLinkedAthlete(parentId: string, athleteId: string) {
  const parent = await getParentDoc(parentId);
  ensureLinked(parent, athleteId);
  const athlete = await getAthleteDoc(athleteId);

  // unlink
  parent.parent.linkedAthletes = (parent.parent.linkedAthletes || []).filter(
    (id: any) => asId(id) !== athleteId,
  );

  if (
    athlete.athlete?.linkedParent &&
    asId(athlete.athlete.linkedParent) === parentId
  ) {
    athlete.athlete.linkedParent = null;
  }

  const reqP = parent.parent.athleteRequests?.find(
    (r: any) => asId(r.athleteId) === athleteId,
  );
  if (reqP) reqP.status = "removed";
  const reqA = athlete.athlete.parentRequests?.find(
    (r: any) => asId(r.parentId) === parentId,
  );
  if (reqA) reqA.status = "removed";

  await parent.save();
  await athlete.save();

  return { removed: true };
}

export async function listPendingAthleteRequests(parentId: string) {
  const parent = (await ParentUserModel.findById(parentId).lean()) as any;
  if (!parent) throw new AppError("Parent not found", 404, "NOT_FOUND");

  const pending = (parent.parent?.athleteRequests || []).filter(
    (r: any) => r.status === "requested",
  );
  if (!pending.length) return { items: [] };

  const ids = pending.map((r: any) => r.athleteId);
  const athletes = (await AthleteUserModel.find({ _id: { $in: ids } })
    .select({ email: 1, displayName: 1, athlete: 1 })
    .lean()) as any[];

  const athleteMap = new Map(
    athletes.map((a) => [asId(a._id), a]),
  );

  const items = await Promise.all(
    pending.map(async (r: any) => {
      const a = athleteMap.get(asId(r.athleteId));
      return {
        athleteId: asId(r.athleteId),
        displayName: a?.displayName ?? a?.athlete?.fullName ?? null,
        photo: await resolveMediaField(a?.athlete?.photoUrl),
        status: r.status,
        createdAt: r.createdAt ?? null,
      };
    }),
  );

  return { items };
}

export async function acceptAthleteRequest(parentId: string, athleteId: string) {
  const parent = await getParentDoc(parentId);
  const athlete = await getAthleteDoc(athleteId);

  const reqP = (parent as any).parent?.athleteRequests?.find(
    (r: any) => asId(r.athleteId) === athleteId && r.status === "requested",
  );
  if (!reqP) throw new AppError("Request not found", 404, "NOT_FOUND");

  reqP.status = "accepted";

  const reqA = athlete.athlete?.parentRequests?.find(
    (r: any) => asId(r.parentId) === parentId,
  );
  if (reqA) reqA.status = "accepted";

  athlete.athlete = athlete.athlete || {};
  athlete.athlete.linkedParent = parent._id;

  (parent as any).parent = (parent as any).parent || {};
  (parent as any).parent.linkedAthletes =
    (parent as any).parent.linkedAthletes || [];
  const alreadyLinked = (parent as any).parent.linkedAthletes.some(
    (id: any) => asId(id) === athleteId,
  );
  if (!alreadyLinked) {
    (parent as any).parent.linkedAthletes.push(athlete._id);
  }

  await (parent as any).save();
  await athlete.save();

  createNotification({
    userId: athleteId,
    type: "link_accepted",
    title: "Link Request Accepted",
    message: "Your parent link request has been accepted.",
    entityType: "user",
    entityId: parentId,
  }).catch(() => {});

  return { linked: true, parentId, athleteId };
}

export async function rejectAthleteRequest(parentId: string, athleteId: string) {
  const parent = await getParentDoc(parentId);
  const athlete = await getAthleteDoc(athleteId);

  const reqP = (parent as any).parent?.athleteRequests?.find(
    (r: any) => asId(r.athleteId) === athleteId && r.status === "requested",
  );
  if (!reqP) throw new AppError("Request not found", 404, "NOT_FOUND");

  reqP.status = "rejected";

  const reqA = athlete.athlete?.parentRequests?.find(
    (r: any) => asId(r.parentId) === parentId,
  );
  if (reqA) reqA.status = "rejected";

  await (parent as any).save();
  await athlete.save();

  return { rejected: true };
}

// Parent edits linked athlete profile (menu: Edit profile)
export async function updateLinkedAthleteProfile(
  parentId: string,
  athleteId: string,
  payload: any,
) {
  const parent = await getParentDoc(parentId);
  ensureLinked(parent, athleteId);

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

  if (payload.dob !== undefined)
    athlete.athlete.dob = payload.dob
      ? parseDobAndValidate13Plus(payload.dob)
      : null;
  if (payload.sport !== undefined) athlete.athlete.sport = payload.sport;
  if (payload.position !== undefined)
    athlete.athlete.position = payload.position;
  if (payload.achievementsText !== undefined)
    athlete.athlete.achievementsText = payload.achievementsText;

  athlete.displayName = athlete.athlete.fullName || athlete.displayName;
  athlete.avatarUrl = athlete.athlete.photoUrl || athlete.avatarUrl;

  await athlete.save();
  return { updated: true };
}

// Parent edits linked athlete privacy (menu: Privacy settings)
export async function updateLinkedAthletePrivacy(
  parentId: string,
  athleteId: string,
  payload: any,
) {
  const parent = await getParentDoc(parentId);
  ensureLinked(parent, athleteId);

  const athlete = await getAthleteDoc(athleteId);
  athlete.athlete = athlete.athlete || {};

  athlete.athlete.privacy = {
    ...(athlete.athlete.privacy || {}),
    ...payload,
  };

  await athlete.save();
  return { updated: true };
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
  } catch {}
  return { following: true };
}

export async function unfollowProgram(userId: string, programId: string) {
  await ProgramFollowModel.deleteOne({ userId, programId });
  return { following: false };
}
