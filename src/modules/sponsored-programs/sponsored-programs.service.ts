import mongoose from "mongoose";
import Program from "../programs/program.model";
import { UserModel } from "../users/user.model";
import SponsoredProgram, {
  type SponsoredProgramDocument,
} from "./sponsored-program.model";
import {
  buildProgramCityLabel,
  buildSponsoredProgramsFilter,
  formatCompactCount,
  formatProgramType,
  formatSportLabel,
  normalizeChoice,
  normalizeText,
  parsePaging,
  resolveProgramVisuals,
  toObjectId,
} from "./sponsored-programs.utils";
import type {
  CreateSponsoredProgramsDTO,
  SponsoredProgramRecord,
  SponsoredProgramsCatalogQuery,
  SponsoredProgramsListQuery,
} from "./sponsored-programs.types";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { createNotificationForAdmins } from "../notifications/notifications.service";

type ProgramLike = {
  _id: unknown;
  ownerId?: unknown;
  name?: string;
  type?: string;
  programType?: string;
  sports?: string[];
  sport?: string;
  ageGroups?: string[];
  city?: string;
  state?: string;
  country?: string;
  coverKey?: string | null;
  heroImageKey?: string | null;
  verified?: boolean;
  ratingAgg?: {
    overallAvg?: number;
    totalReviews?: number;
  };
  ratingAvg?: number;
  ratingCount?: number;
  status?: string;
};

type OwnerLike = {
  _id: unknown;
  displayName?: string | null;
  avatarUrl?: string | null;
  organization?: {
    name?: string | null;
    photoUrl?: string | null;
  } | null;
};

async function getVendorIdentity(ownerId: string) {
  const vendor = await UserModel.findById(ownerId)
    .select("displayName vendor.businessName")
    .lean();

  if (!vendor || vendor.role !== "vendor") {
    throw new AppError("Vendor not found", 404, ERRORS.NOT_FOUND);
  }

  return {
    displayName:
      normalizeText(vendor.displayName) ||
      normalizeText(vendor.vendor?.businessName) ||
      "Sponsor",
  };
}

async function loadProgramOwnerMap(programs: ProgramLike[]) {
  const ownerIds = Array.from(
    new Set(
      programs
        .map((program) => String(program.ownerId || ""))
        .filter((value) => value && value !== "undefined" && value !== "null"),
    ),
  ).map((id) => toObjectId(id, "ownerId"));

  if (!ownerIds.length) {
    return new Map<string, OwnerLike>();
  }

  const owners = (await UserModel.find(
    { _id: { $in: ownerIds } },
    {
      displayName: 1,
      avatarUrl: 1,
      "organization.name": 1,
      "organization.photoUrl": 1,
    },
  ).lean()) as OwnerLike[];

  return new Map<string, OwnerLike>(
    owners.map((owner) => [String(owner._id), owner]),
  );
}

async function mapProgramCard(
  program: ProgramLike,
  owner?: OwnerLike | null,
  sponsorship?: SponsoredProgramRecord | null,
  sponsorName?: string,
) {
  const sportLabel = formatSportLabel(
    Array.isArray(program.sports) && program.sports.length
      ? program.sports[0]
      : program.sport,
  );
  const ageLabel = normalizeText(program.ageGroups?.[0] || "");
  const typeLabel = formatProgramType(program.type || program.programType);
  const cityLabel = buildProgramCityLabel(program);

  const rating = Number(
    program.ratingAgg?.overallAvg ?? program.ratingAvg ?? 0,
  );
  const reviewsCount = Number(
    program.ratingAgg?.totalReviews ?? program.ratingCount ?? 0,
  );

  const ownerPhotoKey =
    normalizeText(owner?.organization?.photoUrl) ||
    normalizeText(owner?.avatarUrl) ||
    "";
  const coverKey =
    normalizeText(program.coverKey) || normalizeText(program.heroImageKey) || "";

  const visuals = await resolveProgramVisuals({
    coverKey,
    ownerPhotoKey,
  });

  return {
    id: sponsorship ? String(sponsorship._id) : String(program._id),
    programId: String(program._id),
    name: normalizeText(program.name),
    city: cityLabel,
    location: cityLabel,
    programType: typeLabel,
    type: typeLabel,
    sport: sportLabel,
    age: ageLabel,
    ageGroup: ageLabel,
    rating: Number.isFinite(rating) ? Math.round(rating * 10) / 10 : 0,
    reviews: formatCompactCount(reviewsCount),
    reviewsCount,
    verified: !!program.verified,
    status: sponsorship?.status || null,
    reviewNotes: sponsorship?.reviewNotes || "",
    reviewedAt: sponsorship?.reviewedAt || null,
    sponsorName: sponsorName || "",
    imageUrl: visuals.image.url,
    imageKey: visuals.image.key,
    logoUrl: visuals.logo.url,
    logoKey: visuals.logo.key,
    requestedAt: sponsorship?.requestedAt || null,
    createdAt: sponsorship?.createdAt || null,
    updatedAt: sponsorship?.updatedAt || null,
    canRequest:
      !sponsorship ||
      sponsorship.status === "rejected",
  };
}

async function getOwnedSponsoredProgramDoc(
  ownerId: string,
  sponsoredProgramId: string,
): Promise<SponsoredProgramDocument> {
  const doc = (await SponsoredProgram.findOne({
    _id: toObjectId(sponsoredProgramId, "id"),
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  })) as SponsoredProgramDocument | null;

  if (!doc) {
    throw new AppError("Sponsored program not found", 404, ERRORS.NOT_FOUND);
  }

  return doc;
}

export async function listSponsoredPrograms(
  ownerId: string,
  query: SponsoredProgramsListQuery,
) {
  const q = normalizeText(query.q);
  const sport = normalizeChoice(query.sport);
  let programIdsFilter: mongoose.Types.ObjectId[] | null = null;

  if (q || sport) {
    const programFilter: Record<string, unknown> = { status: "published" };

    if (q) {
      programFilter.$text = { $search: q };
    }

    if (sport) {
      programFilter.$or = [{ sports: sport }, { sport }];
    }

    const matchingPrograms = (await Program.find(programFilter, {
      _id: 1,
    }).lean()) as Array<{ _id: mongoose.Types.ObjectId }>;

    programIdsFilter = matchingPrograms.map((item) => item._id);
    if (!programIdsFilter.length) {
      return {
        page: 1,
        limit: Math.min(50, Math.max(1, Number(query.limit || 12))),
        total: 0,
        pages: 0,
        items: [],
      };
    }
  }

  const { page, limit, skip } = parsePaging(query);
  const filter = buildSponsoredProgramsFilter(ownerId, query);
  if (programIdsFilter) {
    filter.programId = { $in: programIdsFilter };
  }

  const [records, total, vendorIdentity] = await Promise.all([
    SponsoredProgram.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SponsoredProgram.countDocuments(filter),
    getVendorIdentity(ownerId),
  ]);

  const sponsorships = records as SponsoredProgramRecord[];
  const programIds = sponsorships.map((item) => item.programId);

  const programs = (await Program.find(
    {
      _id: { $in: programIds },
      status: "published",
    },
  ).lean()) as ProgramLike[];

  const programById = new Map<string, ProgramLike>(
    programs.map((program) => [String(program._id), program]),
  );
  const ownerMap = await loadProgramOwnerMap(programs);

  let items = await Promise.all(
    sponsorships
      .map(async (sponsorship) => {
        const program = programById.get(String(sponsorship.programId));
        if (!program) return null;

        return mapProgramCard(
          program,
          ownerMap.get(String(program.ownerId)) || null,
          sponsorship,
          vendorIdentity.displayName,
        );
      }),
  );

  items = items.filter(Boolean);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit) || 1,
    items,
  };
}

export async function getSponsoredProgramsCatalog(
  ownerId: string,
  query: SponsoredProgramsCatalogQuery,
) {
  const { page, limit, skip } = parsePaging(query);
  const filter: Record<string, unknown> = {
    status: "published",
  };

  const q = normalizeText(query.q);
  if (q) {
    filter.$text = { $search: q };
  }

  const sport = normalizeChoice(query.sport);
  if (sport) {
    filter.$or = [{ sports: sport }, { sport }];
  }

  const ageGroup = normalizeText(query.ageGroup);
  if (ageGroup) {
    filter.ageGroups = ageGroup;
  }

  const [programs, total, sponsorships, vendorIdentity] = await Promise.all([
    Program.find(filter).sort({ ratingAvg: -1, updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Program.countDocuments(filter),
    SponsoredProgram.find({
      ownerId: toObjectId(ownerId, "ownerId"),
      deletedAt: null,
    }).lean(),
    getVendorIdentity(ownerId),
  ]);

  const programList = programs as ProgramLike[];
  const ownerMap = await loadProgramOwnerMap(programList);
  const sponsorshipByProgramId = new Map<string, SponsoredProgramRecord>(
    (sponsorships as SponsoredProgramRecord[]).map((item) => [
      String(item.programId),
      item,
    ]),
  );

  const items = await Promise.all(
    programList.map((program) =>
      mapProgramCard(
        program,
        ownerMap.get(String(program.ownerId)) || null,
        sponsorshipByProgramId.get(String(program._id)) || null,
        vendorIdentity.displayName,
      ),
    ),
  );

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit) || 1,
    items,
  };
}

export async function createSponsoredPrograms(
  ownerId: string,
  dto: CreateSponsoredProgramsDTO,
) {
  const vendorIdentity = await getVendorIdentity(ownerId);
  const uniqueProgramIds = Array.from(new Set(dto.programIds.map(String))).map(
    (id) => toObjectId(id, "programId"),
  );

  const programs = (await Program.find({
    _id: { $in: uniqueProgramIds },
    status: "published",
  }).lean()) as ProgramLike[];

  if (programs.length !== uniqueProgramIds.length) {
    throw new AppError(
      "One or more programs are unavailable",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  const programMap = new Map<string, ProgramLike>(
    programs.map((program) => [String(program._id), program]),
  );

  const existing = (await SponsoredProgram.find({
    ownerId: toObjectId(ownerId, "ownerId"),
    programId: { $in: uniqueProgramIds },
    deletedAt: null,
  })) as SponsoredProgramDocument[];

  const existingByProgramId = new Map<string, SponsoredProgramDocument>(
    existing.map((item) => [String(item.programId), item]),
  );

  const createdIds: string[] = [];
  const resubmittedIds: string[] = [];
  const unchangedIds: string[] = [];

  for (const programId of uniqueProgramIds) {
    const key = String(programId);
    const current = existingByProgramId.get(key);

    if (!current) {
      const doc = await SponsoredProgram.create({
        ownerId: toObjectId(ownerId, "ownerId"),
        programId,
        status: "pending",
        requestedAt: new Date(),
      });
      createdIds.push(String(doc._id));

      const program = programMap.get(key);
      if (program) {
        createNotificationForAdmins({
          type: "link_request",
          title: "New sponsored program request",
          message: `${vendorIdentity.displayName} requested to sponsor ${normalizeText(
            program.name,
          )}.`,
          entityType: "program",
          entityId: String(program._id),
          meta: {
            ownerId,
            vendorName: vendorIdentity.displayName,
            sponsoredProgramId: String(doc._id),
            programId: String(program._id),
          },
        }).catch(() => null);
      }

      continue;
    }

    if (current.status === "rejected") {
      current.status = "pending";
      current.reviewNotes = "";
      current.reviewedBy = null;
      current.reviewedAt = null;
      current.requestedAt = new Date();
      await current.save();
      resubmittedIds.push(String(current._id));

      const program = programMap.get(key);
      if (program) {
        createNotificationForAdmins({
          type: "link_request",
          title: "Sponsored program request resubmitted",
          message: `${vendorIdentity.displayName} resubmitted a sponsorship request for ${normalizeText(
            program.name,
          )}.`,
          entityType: "program",
          entityId: String(program._id),
          meta: {
            ownerId,
            vendorName: vendorIdentity.displayName,
            sponsoredProgramId: String(current._id),
            programId: String(program._id),
            resubmission: true,
          },
        }).catch(() => null);
      }

      continue;
    }

    unchangedIds.push(String(current._id));
  }

  return {
    createdCount: createdIds.length,
    resubmittedCount: resubmittedIds.length,
    unchangedCount: unchangedIds.length,
    createdIds,
    resubmittedIds,
    unchangedIds,
  };
}

export async function getSponsoredProgramById(
  ownerId: string,
  sponsoredProgramId: string,
) {
  const [record, vendorIdentity] = await Promise.all([
    getOwnedSponsoredProgramDoc(ownerId, sponsoredProgramId),
    getVendorIdentity(ownerId),
  ]);

  const program = (await Program.findOne({
    _id: record.programId,
    status: "published",
  }).lean()) as ProgramLike | null;

  if (!program) {
    throw new AppError("Program not found", 404, ERRORS.NOT_FOUND);
  }

  const ownerMap = await loadProgramOwnerMap([program]);
  return mapProgramCard(
    program,
    ownerMap.get(String(program.ownerId)) || null,
    record.toObject() as SponsoredProgramRecord,
    vendorIdentity.displayName,
  );
}
