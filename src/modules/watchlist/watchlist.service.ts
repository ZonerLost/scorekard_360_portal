import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { resolveMediaUrl } from "../../shared/utils/mediaUrl";
import Watchlist from "./watchlist.model";
import type { WatchlistKind } from "./watchlist.types";

function parsePaging(q: any) {
  const page = Math.max(1, Number(q.page || 1));
  const limit = Math.min(50, Math.max(1, Number(q.limit || 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function dedupeStrings(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.map((value) => String(value || "").trim()).filter(Boolean)),
  );
}

function toObjectId(id: string, fieldName: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`${fieldName} is invalid`, 422, "VALIDATION_ERROR");
  }

  return new mongoose.Types.ObjectId(id);
}

function getKindFilter(kind: WatchlistKind) {
  if (kind === "watchlist") {
    return { $or: [{ kind: "watchlist" }, { kind: { $exists: false } }] };
  }

  return { kind: "follow" };
}

function mapProgramCard(id: string, kind: WatchlistKind, program: any) {
  const typeLabel = String(program?.type || program?.programType || "").trim();
  const sports = dedupeStrings([...(program?.sports || []), program?.sport]);
  const coverKey =
    String(program?.coverKey || program?.heroImageKey || "").trim() || null;
  const ageGroups = Array.isArray(program?.ageGroups) ? program.ageGroups : [];

  return {
    kind,
    targetType: "program" as const,
    id,
    name: program?.name || "",
    cover: {
      key: coverKey,
      url: resolveMediaUrl(coverKey),
    },
    avatar: null,
    ratingAvg: program?.ratingAgg?.overallAvg ?? program?.ratingAvg ?? 0,
    ratingCount: program?.ratingAgg?.totalReviews ?? program?.ratingCount ?? 0,
    city: program?.city || "",
    state: program?.state || "",
    distanceKm: null,
    sportLabel: sports[0] || "",
    ageGroupLabel: ageGroups.join(", "),
    typeLabel,
  };
}

function mapProviderCard(id: string, kind: WatchlistKind, provider: any) {
  const category = String(
    provider?.category || provider?.title || provider?.categories?.[0] || "",
  ).trim();
  const ageGroups = Array.isArray(provider?.ageGroups)
    ? provider.ageGroups
    : [];
  const avatarKey = String(provider?.avatarKey || "").trim() || null;

  return {
    kind,
    targetType: "provider" as const,
    id,
    name: provider?.displayName || "",
    cover: null,
    avatar: {
      key: avatarKey,
      url: resolveMediaUrl(avatarKey),
    },
    ratingAvg: provider?.ratingAvg || 0,
    ratingCount: provider?.ratingCount || 0,
    city: provider?.city || "",
    state: provider?.state || "",
    distanceKm: null,
    sportLabel: Array.isArray(provider?.sports) ? provider.sports[0] || "" : "",
    ageGroupLabel: ageGroups.join(", "),
    typeLabel: category,
  };
}

async function saveEntry(
  userId: string,
  targetType: "program" | "provider",
  targetId: string,
  kind: WatchlistKind,
) {
  const userObjectId = toObjectId(userId, "userId");
  const targetObjectId = toObjectId(targetId, "targetId");

  const baseFilter = {
    userId: userObjectId,
    targetType,
    targetId: targetObjectId,
  };

  const existing = await Watchlist.findOne({
    ...baseFilter,
    ...getKindFilter(kind),
  }).lean();

  if (existing) {
    return { saved: true, kind, targetType, targetId };
  }

  await Watchlist.create({
    ...baseFilter,
    kind,
  });

  return { saved: true, kind, targetType, targetId };
}

async function removeEntry(
  userId: string,
  targetType: "program" | "provider",
  targetId: string,
  kind: WatchlistKind,
) {
  const userObjectId = toObjectId(userId, "userId");
  const targetObjectId = toObjectId(targetId, "targetId");

  const result = await Watchlist.deleteMany({
    userId: userObjectId,
    targetType,
    targetId: targetObjectId,
    ...getKindFilter(kind),
  });

  return {
    removed: result.deletedCount > 0,
    kind,
    targetType,
    targetId,
  };
}

async function listEntries(userId: string, q: any, kind: WatchlistKind) {
  const { page, limit, skip } = parsePaging(q);

  const filter: any = {
    userId: toObjectId(userId, "userId"),
    ...getKindFilter(kind),
  };

  if (q.targetType) {
    filter.targetType = q.targetType;
  }

  const [rows, total] = await Promise.all([
    Watchlist.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Watchlist.countDocuments(filter),
  ]);

  const programIds = rows
    .filter((row) => row.targetType === "program")
    .map((row) => row.targetId);
  const providerIds = rows
    .filter((row) => row.targetType === "provider")
    .map((row) => row.targetId);

  const Program = (await import("../programs/program.model")).default as any;
  const Provider = (await import("../providers/provider.model")).default as any;

  const [programs, providers] = await Promise.all([
    programIds.length ? Program.find({ _id: { $in: programIds } }).lean() : [],
    providerIds.length
      ? Provider.find({ _id: { $in: providerIds } }).lean()
      : [],
  ]);

  const programMap = new Map<string, any>(
    programs.map((program: any) => [String(program._id), program]),
  );
  const providerMap = new Map<string, any>(
    providers.map((provider: any) => [String(provider._id), provider]),
  );

  const items = rows.map((row: any) => {
    const id = String(row.targetId);

    if (row.targetType === "program") {
      return mapProgramCard(id, kind, programMap.get(id));
    }

    return mapProviderCard(id, kind, providerMap.get(id));
  });

  return { page, limit, total, items };
}

export async function toggleWatch(
  userId: string,
  dto: { targetType: "program" | "provider"; targetId: string },
) {
  if (!dto.targetType || !dto.targetId) {
    throw new AppError("targetType and targetId are required", 422);
  }

  const userObjectId = toObjectId(userId, "userId");
  const targetObjectId = toObjectId(dto.targetId, "targetId");

  const existing = await Watchlist.findOne({
    userId: userObjectId,
    targetType: dto.targetType,
    targetId: targetObjectId,
    ...getKindFilter("watchlist"),
  }).lean();

  if (existing) {
    await Watchlist.deleteMany({
      userId: userObjectId,
      targetType: dto.targetType,
      targetId: targetObjectId,
      ...getKindFilter("watchlist"),
    });
    return { saved: false, kind: "watchlist" as const };
  }

  await Watchlist.create({
    userId: userObjectId,
    targetType: dto.targetType,
    targetId: targetObjectId,
    kind: "watchlist",
  });

  return { saved: true, kind: "watchlist" as const };
}

export async function bookmarkProgram(userId: string, programId: string) {
  return saveEntry(userId, "program", programId, "watchlist");
}

export async function unbookmarkProgram(userId: string, programId: string) {
  return removeEntry(userId, "program", programId, "watchlist");
}

export async function followProgram(userId: string, programId: string) {
  return saveEntry(userId, "program", programId, "follow");
}

export async function unfollowProgram(userId: string, programId: string) {
  return removeEntry(userId, "program", programId, "follow");
}

export async function listWatchlist(userId: string, q: any) {
  return listEntries(userId, q, "watchlist");
}

export async function isFollowingProgram(
  userId: string,
  programId: string,
): Promise<boolean> {
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(programId)) {
    return false;
  }

  const record = await Watchlist.findOne({
    userId: new mongoose.Types.ObjectId(userId),
    targetType: "program",
    targetId: new mongoose.Types.ObjectId(programId),
    kind: "follow",
  })
    .select("_id")
    .lean();

  return record !== null;
}

export async function listFollowing(userId: string, q: any) {
  const data = await listEntries(
    userId,
    {
      ...q,
      targetType: "program",
    },
    "follow",
  );

  return data;
}

/**
 * Legacy compare endpoint kept for compatibility.
 * Preferred endpoint is GET /programs/compare
 */
export async function comparePrograms(ids: string[]) {
  if (!ids?.length) throw new AppError("ids is required", 422);

  const Program = (await import("../programs/program.model")).default as any;

  const objectIds = ids
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  const programs = await Program.find({
    _id: { $in: objectIds },
    status: "published",
  }).lean();

  const programMap = new Map<string, any>(
    programs.map((program: any) => [String(program._id), program]),
  );
  const orderedPrograms = ids.map((id) => programMap.get(id)).filter(Boolean);

  return orderedPrograms.map((program: any) => {
    const typeLabel = String(program.type || program.programType || "").trim();
    const sports = dedupeStrings([...(program.sports || []), program.sport]);

    return {
      id: String(program._id),
      name: program.name,
      distanceKm: null,
      price: program.priceFrom || null,
      ratingAvg: program.ratingAgg?.overallAvg ?? program.ratingAvg ?? 0,
      ratingCount: program.ratingAgg?.totalReviews ?? program.ratingCount ?? 0,
      sportLabel: sports[0] || "",
      ageGroupLabel: (program.ageGroups || []).join(", "),
      typeLabel,
      categoryAverages: program.ratingAgg?.categoryAverages || {},
      contact: {
        phone: program.phone || "",
        email: String(program.email || program.supportEmail || ""),
      },
      cover: {
        key: program.coverKey || program.heroImageKey || null,
        url: resolveMediaUrl(program.coverKey || program.heroImageKey),
      },
    };
  });
}
