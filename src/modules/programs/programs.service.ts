import mongoose from "mongoose";
import Program from "./program.model";
import CoachInvite from "./coachInvite.model";
import type {
  CreateProgramDTO,
  SearchProgramsQuery,
  UpdateProgramDTO,
} from "./programs.types";
import { AppError } from "../../middlewares/error.middleware";
import {
  parsePaging,
  buildSearchFilter,
  buildGeoQuery,
} from "./programs.utils";
import { resolveMediaUrl } from "../../shared/utils/mediaUrl";
import { coerceToS3Key } from "../../shared/utils/media";
import { UserModel } from "../users/user.model";
import { createNotification } from "../notifications/notifications.service";

type ProgramDocLike = {
  _id: mongoose.Types.ObjectId | string;
  name?: string;
  type?: string;
  programType?: string;
  sports?: string[];
  sport?: string;
  ageGroups?: string[];
  city?: string;
  state?: string;
  addressLine?: string;
  ratingAgg?: {
    overallAvg?: number;
    totalReviews?: number;
    categoryAverages?: Record<string, number>;
  };
  ratingAvg?: number;
  ratingCount?: number;
  followersCount?: number;
  coverKey?: string | null;
  thumbnailKey?: string | null;
  heroImageKey?: string | null;
  phone?: string;
  email?: string;
  supportEmail?: string;
  pricing?: Array<{ price?: number; currency?: string }>;
  location?: { type?: string; coordinates?: number[] };
};

function dedupeStrings(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.map((value) => String(value || "").trim()).filter(Boolean)),
  );
}

function normalizeProgramType(dto: {
  type?: string;
  programType?: string;
}): "club" | "team" | "league" {
  const type = String(dto.type || dto.programType || "")
    .trim()
    .toLowerCase();
  if (!type || !["club", "team", "league"].includes(type)) {
    throw new AppError("type/programType must be one of club|team|league", 422);
  }

  return type as "club" | "team" | "league";
}

function normalizeSports(dto: { sports?: string[]; sport?: string }) {
  const fromSports = Array.isArray(dto.sports)
    ? dto.sports.map((value) => String(value || "").trim()).filter(Boolean)
    : [];
  const fallback = String(dto.sport || "").trim();
  const sports = dedupeStrings([...fromSports, fallback]);

  if (!sports.length) {
    throw new AppError("sports/sport is required", 422);
  }

  return sports;
}

function normalizeCoverKey(dto: {
  coverKey?: string | null;
  heroImageKey?: string | null;
  coverImageKey?: string | null;
}) {
  // Priority: coverKey → heroImageKey → coverImageKey (thumbnailKey is NOT a cover fallback)
  const candidates = [dto.coverKey, dto.heroImageKey, dto.coverImageKey];
  for (const candidate of candidates) {
    const v = coerceToS3Key(String(candidate ?? "").trim());
    if (v) return v;
  }
  return null;
}

function normalizeThumbnailKey(dto: {
  thumbnailKey?: string | null;
  thumbnailUrl?: string | null;
  profileImageKey?: string | null;
  coverKey?: string | null;
  heroImageKey?: string | null;
  coverImageKey?: string | null;
}): string | null {
  // Accept explicit thumbnail under any of its known aliases.
  const aliases = [dto.thumbnailKey, dto.thumbnailUrl, dto.profileImageKey];
  for (const alias of aliases) {
    const v = coerceToS3Key(String(alias ?? "").trim());
    if (v) return v;
  }
  // Fall back to the cover key so cards always have an image.
  return normalizeCoverKey(dto);
}

function normalizePostcode(dto: { postcode?: string; postalCode?: string }) {
  return String(dto.postcode || dto.postalCode || "").trim();
}

function normalizeEmail(dto: { email?: string; supportEmail?: string }) {
  return String(dto.email || dto.supportEmail || "").trim();
}

function normalizeRatingAgg(program: ProgramDocLike) {
  const overallAvg = Number(
    program.ratingAgg?.overallAvg ?? program.ratingAvg ?? 0,
  );
  const totalReviews = Number(
    program.ratingAgg?.totalReviews ?? program.ratingCount ?? 0,
  );
  const categoryAverages =
    (program.ratingAgg?.categoryAverages as Record<string, number>) || {};

  return {
    overallAvg: Number.isFinite(overallAvg) ? overallAvg : 0,
    totalReviews: Number.isFinite(totalReviews) ? totalReviews : 0,
    categoryAverages,
  };
}

async function mapProgramCard(program: ProgramDocLike) {
  const type = String(program.type || program.programType || "").trim();
  const sports = dedupeStrings([
    ...(Array.isArray(program.sports) ? program.sports : []),
    program.sport || "",
  ]);
  const coverKey =
    String(program.coverKey || program.heroImageKey || "").trim() || null;
  const thumbnailKey =
    String(program.thumbnailKey || coverKey || "").trim() || null;
  const ratingAgg = normalizeRatingAgg(program);

  const coverUrl = await resolveMediaUrl(coverKey);
  const thumbnailUrl =
    thumbnailKey && thumbnailKey !== coverKey
      ? await resolveMediaUrl(thumbnailKey)
      : coverUrl;

  return {
    id: String(program._id),
    name: program.name || "",
    type,
    typeLabel: type,
    programType: type,
    sports,
    sportLabel: sports[0] || "",
    ageGroups: program.ageGroups || [],
    ageGroupLabel: (program.ageGroups || []).join(", "),
    city: program.city || "",
    state: program.state || "",
    addressLine: program.addressLine || "",
    distanceKm: null,
    ratingAvg: ratingAgg.overallAvg,
    ratingCount: ratingAgg.totalReviews,
    ratingAgg,
    followersCount: program.followersCount || 0,
    cover: { key: coverKey, url: coverUrl },
    coverImageUrl: coverUrl,
    thumbnail: { key: thumbnailKey, url: thumbnailUrl },
    thumbnailUrl,
  };
}

function computeHaversineDistanceKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;

  const dLat = toRad(toLat - fromLat);
  const dLng = toRad(toLng - fromLng);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fromLat)) *
      Math.cos(toRad(toLat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

function summarizePricing(
  pricing: Array<{ price?: number; currency?: string }> = [],
) {
  const prices = pricing
    .map((entry) => Number(entry.price))
    .filter((value) => Number.isFinite(value));

  if (!prices.length) return null;

  const currency =
    pricing.find((entry) => String(entry.currency || "").trim())?.currency ||
    "USD";

  return {
    min: Math.min(...prices),
    max: Math.max(...prices),
    currency,
  };
}

export async function listMyPrograms(
  ownerId: string,
  query: { page?: number; limit?: number; status?: string },
) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
  const skip = (page - 1) * limit;

  const filter: any = { ownerId: new mongoose.Types.ObjectId(ownerId) };
  if (query.status && ["draft", "published"].includes(query.status)) {
    filter.status = query.status;
  }

  const [items, total] = await Promise.all([
    Program.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Program.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: await Promise.all(items.map((item: any) => mapProgramCard(item))),
  };
}

export async function createProgram(ownerId: string, dto: CreateProgramDTO) {
  if (!dto.name) {
    throw new AppError("name is required", 422);
  }
  if (!Number.isFinite(dto.lng) || !Number.isFinite(dto.lat)) {
    throw new AppError("lng and lat are required", 422);
  }

  const type = normalizeProgramType(dto);
  const sports = normalizeSports(dto);
  const coverKey = normalizeCoverKey(dto);
  const thumbnailKey = normalizeThumbnailKey(dto);
  const postcode = normalizePostcode(dto);
  const email = normalizeEmail(dto);

  const doc = await Program.create({
    ownerId: new mongoose.Types.ObjectId(ownerId),
    name: dto.name.trim(),

    type,
    programType: type,

    sports,
    sport: sports[0],

    ageGroups: dto.ageGroups || [],
    tags: dto.tags || [],

    addressLine: dto.addressLine || "",
    city: dto.city || "",
    state: dto.state || "",
    postcode,
    postalCode: postcode,
    country: dto.country || "US",

    location: { type: "Point", coordinates: [dto.lng, dto.lat] },

    coverKey,
    heroImageKey: coverKey,
    thumbnailKey,
    mediaKeys: dto.mediaKeys || [],

    about: dto.about || "",
    phone: dto.phone || "",
    email,
    supportEmail: email,

    verified: !!dto.verified,
    status: dto.status === "published" ? "published" : "draft",
    ratingAgg: {
      overallAvg: 0,
      totalReviews: 0,
      categoryAverages: {},
    },

    headCoach: dto.headCoach
      ? {
          ...dto.headCoach,
          registrationDate: dto.headCoach.registrationDate
            ? new Date(dto.headCoach.registrationDate)
            : null,
        }
      : null,
  });

  return doc;
}

export async function updateProgram(
  ownerId: string,
  programId: string,
  dto: UpdateProgramDTO,
  isAdmin = false,
) {
  const program: any = await Program.findById(programId);
  if (!program) throw new AppError("Program not found", 404);

  if (!isAdmin && String(program.ownerId) !== String(ownerId)) {
    throw new AppError("Not allowed", 403);
  }

  if (dto.name !== undefined) program.name = String(dto.name).trim();

  if (dto.type !== undefined || dto.programType !== undefined) {
    const type = normalizeProgramType(dto);
    program.type = type;
    program.programType = type;
  }

  if (dto.sports !== undefined || dto.sport !== undefined) {
    const sports = normalizeSports(dto);
    program.sports = sports;
    program.sport = sports[0];
  }

  if (dto.ageGroups !== undefined) program.ageGroups = dto.ageGroups || [];
  if (dto.tags !== undefined) program.tags = dto.tags || [];

  if (dto.addressLine !== undefined)
    program.addressLine = dto.addressLine || "";
  if (dto.city !== undefined) program.city = dto.city || "";
  if (dto.state !== undefined) program.state = dto.state || "";
  if (dto.postcode !== undefined || dto.postalCode !== undefined) {
    const postcode = normalizePostcode(dto);
    program.postcode = postcode;
    program.postalCode = postcode;
  }
  if (dto.country !== undefined) program.country = dto.country || "US";

  if (dto.lng !== undefined || dto.lat !== undefined) {
    if (dto.lng === undefined || dto.lat === undefined) {
      throw new AppError("both lng and lat must be provided", 422);
    }

    const lng = Number(dto.lng);
    const lat = Number(dto.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      throw new AppError("lng/lat invalid", 422);
    }

    program.location = { type: "Point", coordinates: [lng, lat] };
  }

  if (
    dto.coverKey !== undefined ||
    dto.heroImageKey !== undefined ||
    dto.coverImageKey !== undefined
  ) {
    const coverKey = normalizeCoverKey(dto);
    program.coverKey = coverKey;
    program.heroImageKey = coverKey;
  }
  if (
    dto.thumbnailKey !== undefined ||
    dto.thumbnailUrl !== undefined ||
    dto.profileImageKey !== undefined
  ) {
    program.thumbnailKey = normalizeThumbnailKey(dto);
  }
  if (dto.mediaKeys !== undefined) program.mediaKeys = dto.mediaKeys || [];

  if (dto.about !== undefined) program.about = dto.about || "";
  if (dto.phone !== undefined) program.phone = dto.phone || "";

  if (dto.email !== undefined || dto.supportEmail !== undefined) {
    const email = normalizeEmail(dto);
    program.email = email;
    program.supportEmail = email;
  }

  if (dto.verified !== undefined) program.verified = !!dto.verified;

  if (dto.headCoach !== undefined) {
    program.headCoach = dto.headCoach
      ? {
          ...dto.headCoach,
          registrationDate: dto.headCoach.registrationDate
            ? new Date(dto.headCoach.registrationDate)
            : null,
        }
      : null;
  }

  if (dto.status !== undefined) program.status = dto.status;

  program.lastActivityAt = new Date();
  await program.save();
  return program;
}

export async function publishProgram(
  ownerId: string,
  programId: string,
  isAdmin = false,
) {
  return updateProgram(ownerId, programId, { status: "published" }, isAdmin);
}

export async function unpublishProgram(
  ownerId: string,
  programId: string,
  isAdmin = false,
) {
  return updateProgram(ownerId, programId, { status: "draft" }, isAdmin);
}

export async function getProgramPublic(programId: string) {
  const program: any = await Program.findOne({
    _id: programId,
    status: "published",
  }).lean();

  if (!program) throw new AppError("Program not found", 404);

  const type = String(program.type || program.programType || "").trim();
  const sports = dedupeStrings([...(program.sports || []), program.sport]);
  const coverKey =
    String(program.coverKey || program.heroImageKey || "").trim() || null;
  const thumbnailKey =
    String(program.thumbnailKey || coverKey || "").trim() || null;
  const email = String(program.email || program.supportEmail || "").trim();
  const ratingAgg = normalizeRatingAgg(program);

  const coverUrl = await resolveMediaUrl(coverKey);
  const thumbnailUrl =
    thumbnailKey && thumbnailKey !== coverKey
      ? await resolveMediaUrl(thumbnailKey)
      : coverUrl;

  const coachPhotoUrl = program.headCoach
    ? await resolveMediaUrl(program.headCoach.photoKey)
    : "";

  const facilityMedia = await Promise.all(
    (program.facilityMedia || []).map(async (item: any) => ({
      type: item.type,
      key: item.key,
      url: await resolveMediaUrl(item.key),
      caption: item.caption || "",
    })),
  );

  const media = await Promise.all(
    (program.media || []).map(async (item: any) => ({
      ...item,
      url: await resolveMediaUrl(item.key),
    })),
  );

  const schedule = await Promise.all(
    (program.schedule || []).map(async (s: any) => ({
      ...s,
      posterUrl: await resolveMediaUrl(s.posterKey),
    })),
  );

  return {
    id: String(program._id),
    name: program.name,

    type,
    typeLabel: type,
    programType: type,

    sports,
    sport: sports[0] || "",
    sportLabel: sports[0] || "",

    ageGroups: program.ageGroups || [],
    ageGroupLabel: (program.ageGroups || []).join(", "),
    tags: program.tags || [],

    addressLine: program.addressLine || "",
    city: program.city || "",
    state: program.state || "",
    postcode: program.postcode || program.postalCode || "",

    verified: !!program.verified,
    distanceKm: null,

    ratingAgg,
    ratingAvg: ratingAgg.overallAvg,
    ratingCount: ratingAgg.totalReviews,
    followersCount: program.followersCount || 0,

    cover: { key: coverKey, url: coverUrl },
    coverImageUrl: coverUrl,
    thumbnail: { key: thumbnailKey, url: thumbnailUrl },
    thumbnailUrl,

    mediaKeys: program.mediaKeys || [],

    about: program.about || "",
    phone: program.phone || "",
    email,

    headCoach: program.headCoach
      ? {
          ...program.headCoach,
          photo: {
            key: program.headCoach.photoKey || null,
            url: coachPhotoUrl,
          },
        }
      : null,

    facilityMedia,
    media,
    schedule,
    pricing: program.pricing || [],
    priceSummary: summarizePricing(program.pricing || []),
    faqs: program.faqs || [],
    highlights: program.highlights || [],
  };
}

export async function searchPrograms(q: SearchProgramsQuery) {
  const { limit, skip, page } = parsePaging(q);
  const filter = buildSearchFilter(q);

  const geo = buildGeoQuery(q);
  if (geo) filter.location = geo;

  let sort: any = { lastActivityAt: -1 };
  const sortBy = q.sortBy || "newest";
  if (sortBy === "topRated")
    sort = { "ratingAgg.overallAvg": -1, ratingAvg: -1 };
  if (sortBy === "mostReviewed")
    sort = { "ratingAgg.totalReviews": -1, ratingCount: -1 };

  const [items, total] = await Promise.all([
    Program.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Program.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: await Promise.all(items.map((item: any) => mapProgramCard(item))),
  };
}

export async function nearbyPrograms(
  lng: number,
  lat: number,
  radiusKm = 25,
  limit = 10,
) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return [];
  }

  const filter: any = { status: "published" };
  filter.location = {
    $near: {
      $geometry: { type: "Point", coordinates: [lng, lat] },
      $maxDistance: radiusKm * 1000,
    },
  };

  const items = await Program.find(filter).limit(limit).lean();
  return Promise.all(items.map((item: any) => mapProgramCard(item)));
}

export async function recordProgramView(programId: string) {
  const program = await Program.findByIdAndUpdate(
    programId,
    { $inc: { profileViews: 1 } },
    { new: true, select: "_id profileViews" },
  ).lean();

  if (!program) throw new AppError("Program not found", 404);
  return {
    id: String(program._id),
    profileViews: (program as any).profileViews || 0,
  };
}

export async function followProgram(programId: string) {
  const program = await Program.findByIdAndUpdate(
    programId,
    { $inc: { followersCount: 1 } },
    { new: true },
  ).lean();

  if (!program) throw new AppError("Program not found", 404);
  return {
    id: String(program._id),
    followersCount: program.followersCount || 0,
  };
}

export async function unfollowProgram(programId: string) {
  const program = await Program.findByIdAndUpdate(
    programId,
    { $inc: { followersCount: -1 } },
    { new: true },
  ).lean();

  if (!program) throw new AppError("Program not found", 404);
  return {
    id: String(program._id),
    followersCount: Math.max(0, program.followersCount || 0),
  };
}

export async function comparePrograms(
  ids: string[],
  viewerLocation?: { lat?: number; lng?: number },
) {
  if (!Array.isArray(ids) || ids.length < 2) {
    throw new AppError("Provide at least 2 ids", 422);
  }

  const sanitizedIds = ids.filter((id) => mongoose.isValidObjectId(id));

  const programs: any[] = await Program.find({
    _id: { $in: sanitizedIds },
    status: "published",
  }).lean();

  const programMap = new Map(
    programs.map((item: any) => [String(item._id), item]),
  );
  const orderedPrograms = sanitizedIds
    .map((id) => programMap.get(id))
    .filter(Boolean);

  const hasLocation =
    viewerLocation !== undefined &&
    Number.isFinite(Number(viewerLocation.lat)) &&
    Number.isFinite(Number(viewerLocation.lng));

  const fromLat = Number(viewerLocation?.lat);
  const fromLng = Number(viewerLocation?.lng);

  return Promise.all(
    orderedPrograms.map(async (program: any) => {
      const type = String(program.type || program.programType || "").trim();
      const sports = dedupeStrings([...(program.sports || []), program.sport]);
      const coverKey =
        String(program.coverKey || program.heroImageKey || "").trim() || null;
      const ratingAgg = normalizeRatingAgg(program);
      const coverUrl = await resolveMediaUrl(coverKey);

      let distanceKm: number | null = null;
      if (hasLocation && Array.isArray(program.location?.coordinates)) {
        const [toLng, toLat] = program.location.coordinates;
        if (Number.isFinite(toLat) && Number.isFinite(toLng)) {
          distanceKm = computeHaversineDistanceKm(
            fromLat,
            fromLng,
            toLat,
            toLng,
          );
        }
      }

      return {
        id: String(program._id),
        name: program.name,
        type,
        typeLabel: type,
        sports,
        sportLabel: sports[0] || "",
        ageGroups: program.ageGroups || [],
        ageGroupLabel: (program.ageGroups || []).join(", "),
        city: program.city || "",
        state: program.state || "",
        distanceKm,
        cover: { key: coverKey, url: coverUrl },
        thumbnailUrl: coverUrl,
        coverImageUrl: coverUrl,
        pricing: program.pricing || [],
        priceSummary: summarizePricing(program.pricing || []),
        ratingAgg,
        overallRating: ratingAgg.overallAvg,
        totalReviews: ratingAgg.totalReviews,
        categoryAverages: ratingAgg.categoryAverages,
        contact: {
          phone: program.phone || "",
          email: String(program.email || program.supportEmail || ""),
        },
      };
    }),
  );
}

// ─── Coach Invite ────────────────────────────────────────────────────────────

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function formatInvite(doc: any) {
  return {
    id: String(doc._id),
    programId: String(doc.programId),
    invitedEmail: doc.invitedEmail,
    coachId: doc.coachId ? String(doc.coachId) : null,
    status: doc.status,
    expiresAt: doc.expiresAt,
    createdAt: doc.createdAt,
  };
}

export async function inviteCoach(
  ownerId: string,
  programId: string,
  email: string,
) {
  if (!mongoose.isValidObjectId(programId)) {
    throw new AppError("Program not found", 404);
  }

  const program: any = await Program.findById(programId).lean();
  if (!program) throw new AppError("Program not found", 404);
  if (String(program.ownerId) !== String(ownerId)) {
    throw new AppError("Not allowed", 403);
  }

  const normalizedEmail = String(email).toLowerCase().trim();

  // Prevent duplicate pending invite
  const existing = await CoachInvite.findOne({
    programId: new mongoose.Types.ObjectId(programId),
    invitedEmail: normalizedEmail,
    status: "pending",
  }).lean();

  if (existing) {
    throw new AppError("A pending invite already exists for this email", 409);
  }

  // Resolve coach user if they already have an account
  const coachUser: any = await UserModel.findOne({
    email: normalizedEmail,
    role: "coach",
  })
    .select("_id displayName")
    .lean();

  const invite = await CoachInvite.create({
    programId: new mongoose.Types.ObjectId(programId),
    invitedBy: new mongoose.Types.ObjectId(ownerId),
    invitedEmail: normalizedEmail,
    coachId: coachUser ? coachUser._id : null,
    status: "pending",
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
  });

  // Notify coach in-app if they have an account
  if (coachUser) {
    await createNotification({
      userId: String(coachUser._id),
      type: "coach_application",
      title: "Coach Invite",
      message: `You have been invited to coach "${program.name}".`,
      entityType: "program",
      entityId: programId,
      meta: { inviteId: String(invite._id) },
    }).catch(() => {}); // non-critical
  }

  return formatInvite(invite);
}

export async function listProgramInvites(ownerId: string, programId: string) {
  if (!mongoose.isValidObjectId(programId)) {
    throw new AppError("Program not found", 404);
  }

  const program: any = await Program.findById(programId).select("ownerId").lean();
  if (!program) throw new AppError("Program not found", 404);
  if (String(program.ownerId) !== String(ownerId)) {
    throw new AppError("Not allowed", 403);
  }

  const invites = await CoachInvite.find({
    programId: new mongoose.Types.ObjectId(programId),
  })
    .sort({ createdAt: -1 })
    .lean();

  return invites.map(formatInvite);
}

export async function listMyCoachInvites(coachUserId: string) {
  const coachUser: any = await UserModel.findById(coachUserId)
    .select("email")
    .lean();
  if (!coachUser) throw new AppError("User not found", 404);

  const invites = await CoachInvite.find({
    $or: [
      { coachId: new mongoose.Types.ObjectId(coachUserId) },
      { invitedEmail: coachUser.email.toLowerCase() },
    ],
    status: "pending",
    expiresAt: { $gt: new Date() },
  })
    .sort({ createdAt: -1 })
    .lean();

  // Enrich with program names
  const programIds = invites.map((inv: any) => inv.programId);
  const programs: any[] = await Program.find({ _id: { $in: programIds } })
    .select("name type sports city")
    .lean();
  const programMap = new Map(programs.map((p) => [String(p._id), p]));

  return invites.map((inv: any) => {
    const prog = programMap.get(String(inv.programId));
    return {
      ...formatInvite(inv),
      program: prog
        ? {
            id: String(prog._id),
            name: prog.name,
            type: prog.type,
            sports: prog.sports || [],
            city: prog.city || "",
          }
        : null,
    };
  });
}

export async function respondToCoachInvite(
  coachUserId: string,
  inviteId: string,
  action: "accept" | "decline",
) {
  if (!mongoose.isValidObjectId(inviteId)) {
    throw new AppError("Invite not found", 404);
  }

  const coachUser: any = await UserModel.findById(coachUserId).lean();
  if (!coachUser) throw new AppError("User not found", 404);

  const invite: any = await CoachInvite.findById(inviteId);
  if (!invite) throw new AppError("Invite not found", 404);

  const emailMatch =
    invite.invitedEmail === coachUser.email.toLowerCase() ||
    (invite.coachId && String(invite.coachId) === String(coachUserId));

  if (!emailMatch) throw new AppError("Invite not found", 404);

  if (invite.status !== "pending") {
    throw new AppError(`Invite is already ${invite.status}`, 409);
  }

  if (invite.expiresAt < new Date()) {
    throw new AppError("Invite has expired", 410);
  }

  invite.status = action === "accept" ? "accepted" : "declined";
  invite.coachId = new mongoose.Types.ObjectId(coachUserId);
  await invite.save();

  if (action === "accept") {
    // Populate headCoach on the program from coach's profile
    const coachProfile = (coachUser as any).coach || {};
    await Program.findByIdAndUpdate(invite.programId, {
      $set: {
        headCoach: {
          userId: new mongoose.Types.ObjectId(coachUserId),
          name:
            String(coachProfile.fullName || coachUser.displayName || coachUser.email).trim() ||
            coachUser.email,
          photoKey: coachProfile.photoUrl || null,
          email: coachUser.email,
          sport: (coachProfile.sports || [])[0] || null,
          experienceYears: Number(coachProfile.experienceYears) || 0,
          description: coachProfile.bio || "",
          certifications: coachProfile.certifications || [],
          specializations: coachProfile.specializations || [],
          currentTeams: coachProfile.currentTeams || [],
          achievements: coachProfile.achievements || [],
        },
        lastActivityAt: new Date(),
      },
    });

    // Notify program owner
    await createNotification({
      userId: String(invite.invitedBy),
      type: "coach_application",
      title: "Coach Accepted Invite",
      message: `${coachProfile.fullName || coachUser.email} accepted your coach invite.`,
      entityType: "program",
      entityId: String(invite.programId),
      meta: { inviteId: String(invite._id), coachId: coachUserId },
    }).catch(() => {});
  }

  return formatInvite(invite);
}

// ─── Coach: programs assigned to me ──────────────────────────────────────────

export async function listCoachPrograms(coachUserId: string, q: any) {
  const { page, limit, skip } = parsePaging(q);

  const filter: any = {
    "headCoach.userId": new mongoose.Types.ObjectId(coachUserId),
    deletedAt: null,
  };

  const [docs, total] = await Promise.all([
    Program.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Program.countDocuments(filter),
  ]);

  const items = await Promise.all(docs.map((d: any) => mapProgramCard(d)));
  return { page, limit, total, items };
}

// ─── Owner: active coaches for a program ─────────────────────────────────────

export async function listActiveProgramCoaches(ownerId: string, programId: string) {
  if (!mongoose.isValidObjectId(programId)) {
    throw new AppError("Program not found", 404);
  }

  const program: any = await Program.findById(programId)
    .select("ownerId headCoach")
    .lean();
  if (!program) throw new AppError("Program not found", 404);
  if (String(program.ownerId) !== String(ownerId)) {
    throw new AppError("Not allowed", 403);
  }

  const acceptedInvites = await CoachInvite.find({
    programId: new mongoose.Types.ObjectId(programId),
    status: "accepted",
  })
    .sort({ updatedAt: -1 })
    .lean();

  const coachIds = acceptedInvites
    .filter((inv: any) => inv.coachId)
    .map((inv: any) => inv.coachId);

  const coachUsers: any[] = coachIds.length
    ? await UserModel.find({ _id: { $in: coachIds } })
        .select("email displayName avatarUrl coach")
        .lean()
    : [];

  const coachMap = new Map(coachUsers.map((u) => [String(u._id), u]));

  const coaches = await Promise.all(
    acceptedInvites.map(async (inv: any) => {
      const user = coachMap.get(String(inv.coachId));
      const isHead =
        program.headCoach?.userId &&
        String(program.headCoach.userId) === String(inv.coachId);
      return {
        inviteId: String(inv._id),
        coachId: inv.coachId ? String(inv.coachId) : null,
        invitedEmail: inv.invitedEmail,
        isHeadCoach: !!isHead,
        acceptedAt: (inv as any).updatedAt ?? null,
        profile: user
          ? {
              displayName: user.displayName ?? user.coach?.fullName ?? null,
              email: user.email,
              avatarUrl: user.avatarUrl ?? null,
              sports: user.coach?.sports ?? [],
              experienceYears: user.coach?.experienceYears ?? 0,
            }
          : null,
      };
    }),
  );

  return { items: coaches };
}
