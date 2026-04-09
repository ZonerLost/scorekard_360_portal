import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { resolveMediaUrl } from "../../shared/utils/media";
import type {
  SponsoredProgramStatus,
  SponsoredProgramsCatalogQuery,
  SponsoredProgramsListQuery,
} from "./sponsored-programs.types";

export function parsePaging(
  query: SponsoredProgramsListQuery | SponsoredProgramsCatalogQuery,
) {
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

export function normalizeChoice(value: unknown) {
  return normalizeText(value).toLowerCase().replace(/\s+/g, "_");
}

export function parseSponsoredProgramStatus(
  value: unknown,
): SponsoredProgramStatus | undefined {
  const normalized = normalizeChoice(value);
  if (!normalized) return undefined;

  if (
    normalized === "pending" ||
    normalized === "sponsored" ||
    normalized === "rejected"
  ) {
    return normalized;
  }

  throw new AppError(
    "Invalid sponsored program status",
    422,
    ERRORS.VALIDATION_ERROR,
  );
}

export function buildSponsoredProgramsFilter(
  ownerId: string,
  query: SponsoredProgramsListQuery,
) {
  const filter: Record<string, unknown> = {
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  };

  const status = parseSponsoredProgramStatus(query.status);
  if (status) {
    filter.status = status;
  }

  return filter;
}

export function formatProgramType(value: unknown) {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) return "";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function formatSportLabel(value: unknown) {
  const normalized = normalizeText(value);
  if (!normalized) return "";
  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function formatCompactCount(value: unknown) {
  const count = Number(value || 0);
  if (!Number.isFinite(count) || count <= 0) return "0";
  if (count >= 1000000) {
    return `${Math.round((count / 1000000) * 10) / 10}m`;
  }
  if (count >= 1000) {
    return `${Math.round((count / 1000) * 10) / 10}k`;
  }
  return String(count);
}

export function buildProgramCityLabel(program: {
  city?: string;
  state?: string;
  country?: string;
}) {
  const parts = [program.city, program.state || program.country]
    .map((value) => normalizeText(value))
    .filter(Boolean);
  return parts.join(", ");
}

export async function resolveProgramVisuals(params: {
  coverKey?: string | null;
  ownerPhotoKey?: string | null;
}) {
  const imageKey = normalizeText(params.coverKey) || null;
  const logoKey =
    normalizeText(params.ownerPhotoKey) || normalizeText(params.coverKey) || null;

  const [imageUrl, logoUrl] = await Promise.all([
    imageKey ? resolveMediaUrl(imageKey) : Promise.resolve(""),
    logoKey ? resolveMediaUrl(logoKey) : Promise.resolve(""),
  ]);

  return {
    image: { key: imageKey, url: imageUrl },
    logo: { key: logoKey, url: logoUrl },
  };
}
