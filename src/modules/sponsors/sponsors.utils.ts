import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { isS3Key, resolveMediaUrl } from "../../shared/utils/media";
import type { SponsorListQuery, SponsorStatus } from "./sponsors.types";

export function parsePaging(query: SponsorListQuery) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function toObjectId(value: string, fieldName: string) {
  const normalized = String(value || "").trim();
  if (!mongoose.isValidObjectId(normalized)) {
    throw new AppError(`${fieldName} is invalid`, 422, ERRORS.VALIDATION_ERROR);
  }
  return new mongoose.Types.ObjectId(normalized);
}

export function normalizeText(value: unknown) {
  return String(value || "").trim();
}

export function normalizeOptionalText(value: unknown) {
  const normalized = normalizeText(value);
  return normalized || "";
}

export function normalizeOptionalKey(value: unknown) {
  const normalized = normalizeText(value);
  if (!normalized) return null;
  if (!isS3Key(normalized)) {
    throw new AppError(
      "Media key must be a valid S3 key",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
  return normalized;
}

export function normalizeMediaKey(...values: Array<unknown>) {
  for (const value of values) {
    const normalized = normalizeText(value);
    if (!normalized) continue;
    return normalizeOptionalKey(normalized);
  }
  return null;
}

export function parseSponsorStatus(value: unknown): SponsorStatus | undefined {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) return undefined;
  if (
    normalized === "pending" ||
    normalized === "active" ||
    normalized === "inactive"
  ) {
    return normalized;
  }
  throw new AppError("Invalid sponsor status", 422, ERRORS.VALIDATION_ERROR);
}

export function buildSearchFilter(query: SponsorListQuery) {
  const filter: any = { deletedAt: null };

  if (query.status) {
    filter.status = parseSponsorStatus(query.status);
  }

  if (query.programId) {
    filter.programId = toObjectId(String(query.programId), "programId");
  }

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(q, "i");
    filter.$or = [
      { campaignName: rx },
      { subtitle: rx },
      { campaignLink: rx },
      { programName: rx },
      { category: rx },
      { region: rx },
      { "contact.name": rx },
      { "contact.email": rx },
      { "contact.phone": rx },
    ];
  }

  return filter;
}

export async function mapSponsorAdmin(item: any) {
  const logoKey = item?.logoKey || null;
  const bannerKey = item?.bannerKey || null;

  const [logoUrl, bannerUrl] = await Promise.all([
    logoKey ? resolveMediaUrl(String(logoKey)) : Promise.resolve(""),
    bannerKey ? resolveMediaUrl(String(bannerKey)) : Promise.resolve(""),
  ]);

  return {
    id: String(item._id),
    campaignName: item.campaignName || "",
    subtitle: item.subtitle || "",
    campaignLink: item.campaignLink || "",

    programId: item.programId ? String(item.programId) : null,
    programName: item.programName || "",
    program: item.programName || "",

    contactName: item.contact?.name || "",
    contactEmail: item.contact?.email || "",
    contactPhone: item.contact?.phone || "",
    contact: item.contact?.name || "",

    category: item.category || "",
    region: item.region || "",

    status: item.status || "pending",
    clicks: Number(item.clicks || 0),

    sponsor: { key: logoKey, url: logoUrl },
    sponsorImage: logoUrl,
    sponsorImageKey: logoKey,

    banner: { key: bannerKey, url: bannerUrl },
    bannerImage: bannerUrl,
    bannerImageKey: bannerKey,

    reviewNotes: item.reviewNotes || "",
    reviewedBy: item.reviewedBy ? String(item.reviewedBy) : null,
    reviewedAt: item.reviewedAt || null,

    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
