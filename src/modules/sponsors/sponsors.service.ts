import Sponsor from "./sponsor.model";
import Program from "../programs/program.model";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import {
  buildSearchFilter,
  mapSponsorAdmin,
  normalizeMediaKey,
  normalizeOptionalText,
  normalizeText,
  parsePaging,
  parseSponsorStatus,
  toObjectId,
} from "./sponsors.utils";
import type {
  CreateSponsorDTO,
  SponsorContactDTO,
  SponsorListQuery,
  SponsorReviewActionDTO,
  SponsorStatus,
  UpdateSponsorDTO,
} from "./sponsors.types";

function normalizeContact(
  contact: Partial<SponsorContactDTO> | undefined,
  fallback?: {
    name?: string;
    email?: string;
    phone?: string;
  } | null,
) {
  const name = normalizeText(contact?.name ?? fallback?.name);
  if (!name) {
    throw new AppError(
      "contact.name is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return {
    name,
    email: normalizeOptionalText(contact?.email ?? fallback?.email),
    phone: normalizeOptionalText(contact?.phone ?? fallback?.phone),
  };
}

async function resolveProgramContext(programId: string) {
  const program: any = await Program.findById(programId)
    .select("name sport sports country")
    .lean();

  if (!program) {
    throw new AppError("Program not found", 404, ERRORS.NOT_FOUND);
  }

  const sports = Array.isArray(program.sports) ? program.sports : [];
  const defaultCategory =
    normalizeText(program.sport) || normalizeText(sports[0]) || "";

  return {
    programId: toObjectId(programId, "programId"),
    programName: normalizeText(program.name),
    defaultCategory,
    defaultRegion: normalizeText(program.country),
  };
}

async function getSponsorDocById(sponsorId: string) {
  const sponsor: any = await Sponsor.findOne({
    _id: toObjectId(sponsorId, "id"),
    deletedAt: null,
  });

  if (!sponsor) {
    throw new AppError("Sponsor not found", 404, ERRORS.NOT_FOUND);
  }

  return sponsor;
}

function resolveStatus(value: unknown, fallback: SponsorStatus = "pending") {
  return parseSponsorStatus(value) || fallback;
}

export async function listSponsors(query: SponsorListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildSearchFilter(query);

  const [items, total] = await Promise.all([
    Sponsor.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Sponsor.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: await Promise.all(items.map((item: any) => mapSponsorAdmin(item))),
  };
}

export async function getSponsorById(sponsorId: string) {
  const sponsor = await Sponsor.findOne({
    _id: toObjectId(sponsorId, "id"),
    deletedAt: null,
  }).lean();

  if (!sponsor) {
    throw new AppError("Sponsor not found", 404, ERRORS.NOT_FOUND);
  }

  return mapSponsorAdmin(sponsor);
}

export async function createSponsor(adminUserId: string, dto: CreateSponsorDTO) {
  const program = await resolveProgramContext(dto.programId);

  const doc = await Sponsor.create({
    campaignName: normalizeText(dto.campaignName),
    subtitle: normalizeOptionalText(dto.subtitle),
    campaignLink: normalizeText(dto.campaignLink),

    programId: program.programId,
    programName: program.programName,

    contact: normalizeContact(dto.contact),

    category: normalizeText(dto.category) || program.defaultCategory,
    region: normalizeText(dto.region) || program.defaultRegion,

    logoKey: normalizeMediaKey(dto.logoKey, dto.sponsorImageKey),
    bannerKey: normalizeMediaKey(dto.bannerKey, dto.bannerImageKey),

    status: resolveStatus(dto.status, "pending"),
    createdBy: toObjectId(adminUserId, "adminUserId"),
    updatedBy: toObjectId(adminUserId, "adminUserId"),
  });

  return getSponsorById(String(doc._id));
}

export async function updateSponsor(
  adminUserId: string,
  sponsorId: string,
  dto: UpdateSponsorDTO,
) {
  const sponsor = await getSponsorDocById(sponsorId);

  let nextProgramContext: Awaited<ReturnType<typeof resolveProgramContext>> | null =
    null;

  if (dto.programId !== undefined) {
    nextProgramContext = await resolveProgramContext(String(dto.programId));
    sponsor.programId = nextProgramContext.programId;
    sponsor.programName = nextProgramContext.programName;
  }

  if (dto.campaignName !== undefined) {
    sponsor.campaignName = normalizeText(dto.campaignName);
  }
  if (dto.subtitle !== undefined) {
    sponsor.subtitle = normalizeOptionalText(dto.subtitle);
  }
  if (dto.campaignLink !== undefined) {
    sponsor.campaignLink = normalizeText(dto.campaignLink);
  }
  if (dto.contact !== undefined) {
    sponsor.contact = normalizeContact(dto.contact, sponsor.contact);
  }
  if (dto.category !== undefined) {
    sponsor.category = normalizeOptionalText(dto.category);
  } else if (nextProgramContext && !normalizeText(sponsor.category)) {
    sponsor.category = nextProgramContext.defaultCategory;
  }

  if (dto.region !== undefined) {
    sponsor.region = normalizeOptionalText(dto.region);
  } else if (nextProgramContext && !normalizeText(sponsor.region)) {
    sponsor.region = nextProgramContext.defaultRegion;
  }

  if (dto.logoKey !== undefined || dto.sponsorImageKey !== undefined) {
    sponsor.logoKey = normalizeMediaKey(dto.logoKey, dto.sponsorImageKey);
  }
  if (dto.bannerKey !== undefined || dto.bannerImageKey !== undefined) {
    sponsor.bannerKey = normalizeMediaKey(dto.bannerKey, dto.bannerImageKey);
  }
  if (dto.status !== undefined) {
    sponsor.status = resolveStatus(dto.status, sponsor.status);
  }

  sponsor.updatedBy = toObjectId(adminUserId, "adminUserId");

  await sponsor.save();
  return getSponsorById(String(sponsor._id));
}

async function setSponsorStatus(
  adminUserId: string,
  sponsorId: string,
  status: SponsorStatus,
  action?: SponsorReviewActionDTO,
) {
  const sponsor = await getSponsorDocById(sponsorId);
  sponsor.status = status;
  sponsor.reviewNotes = normalizeOptionalText(action?.notes);
  sponsor.reviewedBy = toObjectId(adminUserId, "adminUserId");
  sponsor.reviewedAt = new Date();
  sponsor.updatedBy = toObjectId(adminUserId, "adminUserId");

  await sponsor.save();

  return {
    id: String(sponsor._id),
    status: sponsor.status,
    reviewNotes: sponsor.reviewNotes,
    reviewedAt: sponsor.reviewedAt,
  };
}

export async function approveSponsor(
  adminUserId: string,
  sponsorId: string,
  action?: SponsorReviewActionDTO,
) {
  return setSponsorStatus(adminUserId, sponsorId, "active", action);
}

export async function rejectSponsor(
  adminUserId: string,
  sponsorId: string,
  action?: SponsorReviewActionDTO,
) {
  return setSponsorStatus(adminUserId, sponsorId, "inactive", action);
}

export async function deleteSponsor(adminUserId: string, sponsorId: string) {
  const sponsor = await getSponsorDocById(sponsorId);
  sponsor.deletedAt = new Date();
  sponsor.status = "inactive";
  sponsor.updatedBy = toObjectId(adminUserId, "adminUserId");
  await sponsor.save();

  return {
    deleted: true,
    id: String(sponsor._id),
  };
}

export async function incrementSponsorClicks(sponsorId: string) {
  const sponsor = await Sponsor.findOneAndUpdate(
    {
      _id: toObjectId(sponsorId, "id"),
      deletedAt: null,
    },
    { $inc: { clicks: 1 } },
    { new: true },
  ).lean();

  if (!sponsor) {
    throw new AppError("Sponsor not found", 404, ERRORS.NOT_FOUND);
  }

  return {
    id: String(sponsor._id),
    clicks: Number(sponsor.clicks || 0),
  };
}
