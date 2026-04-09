import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import {
  belongsToUserKeyPrefix,
  isS3Key,
  resolveMediaUrl,
} from "../../shared/utils/media";
import type {
  CampaignListQuery,
  CampaignRecord,
  CampaignStatus,
} from "./campaigns.types";

export function parsePaging(query: CampaignListQuery) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 12)));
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

export function normalizeRequiredText(value: unknown, fieldName: string) {
  const normalized = normalizeText(value);
  if (!normalized) {
    throw new AppError(
      `${fieldName} is required`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
  return normalized;
}

export function normalizeChoice(value: unknown, fieldName: string) {
  const normalized = normalizeRequiredText(value, fieldName)
    .toLowerCase()
    .replace(/\s+/g, "_");

  if (!/^[a-z0-9_-]{2,80}$/.test(normalized)) {
    throw new AppError(
      `${fieldName} is invalid`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return normalized;
}

export function normalizeUrl(value: unknown, fieldName: string) {
  const normalized = normalizeRequiredText(value, fieldName);

  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Invalid protocol");
    }
    return parsed.toString();
  } catch {
    throw new AppError(
      `${fieldName} must be a valid URL`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
}

export function parseCampaignStatus(
  value: unknown,
): CampaignStatus | undefined {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) return undefined;

  if (
    normalized === "pending" ||
    normalized === "active" ||
    normalized === "rejected"
  ) {
    return normalized;
  }

  throw new AppError("Invalid campaign status", 422, ERRORS.VALIDATION_ERROR);
}

export function resolveBannerKey(
  ownerId: string,
  ...values: Array<unknown>
) {
  for (const value of values) {
    const normalized = normalizeText(value);
    if (!normalized) continue;

    if (!isS3Key(normalized)) {
      throw new AppError(
        "bannerKey must be a valid S3 key",
        422,
        ERRORS.VALIDATION_ERROR,
      );
    }

    if (!belongsToUserKeyPrefix(normalized, ownerId, "campaigns")) {
      throw new AppError(
        "bannerKey must belong to the authenticated vendor",
        422,
        ERRORS.VALIDATION_ERROR,
      );
    }

    return normalized;
  }

  return null;
}

export function buildCampaignSearchFilter(
  ownerId: string,
  query: CampaignListQuery,
) {
  const filter: Record<string, unknown> = {
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  };

  const status = parseCampaignStatus(query.status);
  if (status) {
    filter.status = status;
  }

  const sport = normalizeText(query.sport).toLowerCase();
  if (sport) {
    filter.sport = sport;
  }

  const region = normalizeText(query.region).toLowerCase();
  if (region) {
    filter.region = region;
  }

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(q, "i");
    filter.$or = [
      { heading: rx },
      { link: rx },
      { sport: rx },
      { region: rx },
    ];
  }

  return filter;
}

export async function mapCampaign(item: CampaignRecord) {
  const bannerKey = item.bannerKey || null;
  const bannerUrl = bannerKey ? await resolveMediaUrl(bannerKey) : "";

  return {
    id: String(item._id),
    heading: item.heading || "",
    link: item.link || "",
    sport: item.sport || "",
    region: item.region || "",
    status: item.status || "pending",
    clicks: Number(item.clicks || 0),
    banner: {
      key: bannerKey,
      url: bannerUrl,
    },
    bannerKey,
    bannerUrl,
    reviewNotes: item.reviewNotes || "",
    reviewedBy: item.reviewedBy ? String(item.reviewedBy) : null,
    reviewedAt: item.reviewedAt || null,
    submittedAt: item.lastSubmittedAt || item.createdAt || null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
