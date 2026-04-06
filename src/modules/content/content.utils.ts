import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { isS3Key, resolveMediaUrl } from "../../shared/utils/media";
import type {
  BlogListQuery,
  BlogStatus,
  FaqCategory,
  FaqListQuery,
} from "./content.types";

export function parsePaging(query: { page?: unknown; limit?: unknown }) {
  const parsedPage = Number(query.page || 1);
  const parsedLimit = Number(query.limit || 10);
  const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(50, Math.max(1, parsedLimit))
    : 10;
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

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isExternalUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeThumbnailInput(
  thumbnailKey?: unknown,
  thumbnailUrl?: unknown,
) {
  const candidates = [normalizeText(thumbnailKey), normalizeText(thumbnailUrl)].filter(Boolean);

  if (!candidates.length) {
    return {
      thumbnailKey: null,
      thumbnailExternalUrl: null,
    };
  }

  const value = candidates[0];
  if (isS3Key(value)) {
    return {
      thumbnailKey: value,
      thumbnailExternalUrl: null,
    };
  }

  if (isExternalUrl(value)) {
    return {
      thumbnailKey: null,
      thumbnailExternalUrl: value,
    };
  }

  throw new AppError(
    "Thumbnail must be a valid S3 key or URL",
    422,
    ERRORS.VALIDATION_ERROR,
  );
}

export async function resolveThumbnail(item: {
  thumbnailKey?: string | null;
  thumbnailExternalUrl?: string | null;
}) {
  const thumbnailKey = normalizeText(item.thumbnailKey);
  if (thumbnailKey) {
    return resolveMediaUrl(thumbnailKey);
  }

  return normalizeText(item.thumbnailExternalUrl);
}

export function parseBlogStatus(value: unknown): BlogStatus | undefined {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) return undefined;

  if (normalized === "active" || normalized === "inactive") {
    return normalized;
  }

  throw new AppError("Invalid blog status", 422, ERRORS.VALIDATION_ERROR);
}

export function parseFaqCategory(value: unknown): FaqCategory | undefined {
  const normalized = normalizeText(value);
  if (!normalized) return undefined;

  if (
    normalized === "Programs" ||
    normalized === "Coach" ||
    normalized === "Parent" ||
    normalized === "Athlete"
  ) {
    return normalized;
  }

  throw new AppError("Invalid FAQ category", 422, ERRORS.VALIDATION_ERROR);
}

export function buildBlogFilter(query: BlogListQuery) {
  const filter: any = { deletedAt: null };

  if (query.status) {
    filter.status = parseBlogStatus(query.status);
  }

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: rx }, { description: rx }, { content: rx }];
  }

  return filter;
}

export function buildFaqFilter(query: FaqListQuery) {
  const filter: any = { deletedAt: null };

  if (query.category) {
    filter.category = parseFaqCategory(query.category);
  }

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ question: rx }, { answer: rx }, { category: rx }];
  }

  return filter;
}

export async function mapBlogAdmin(item: any) {
  return {
    id: String(item._id),
    title: item.title || "",
    description: item.description || "",
    content: item.content || "",
    status: item.status || "active",
    thumbnailKey: item.thumbnailKey || null,
    thumbnailUrl: await resolveThumbnail(item),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function mapFaqAdmin(item: any) {
  return {
    id: String(item._id),
    question: item.question || "",
    answer: item.answer || "",
    category: item.category || "Programs",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export function toTitleCase(value: unknown) {
  return normalizeText(value)
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function formatRoleLabel(value: unknown) {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized) return "";
  if (normalized === "organization") return "Program Owner";
  if (normalized === "vendor") return "Service Provider";
  return toTitleCase(normalized);
}

export function buildUserDisplayName(user: any) {
  if (!user) return "";

  return (
    [normalizeText(user.firstName), normalizeText(user.lastName)]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    normalizeText(user.displayName) ||
    normalizeText(user.parent?.fullName) ||
    normalizeText(user.athlete?.fullName) ||
    normalizeText(user.coach?.fullName) ||
    normalizeText(user.organization?.name) ||
    normalizeText(user.vendor?.businessName) ||
    normalizeText(user.email).split("@")[0] ||
    ""
  );
}

export async function resolveUserAvatar(user: any) {
  if (!user) return "";

  const candidate =
    normalizeText(user.avatarUrl) ||
    normalizeText(user.parent?.photoUrl) ||
    normalizeText(user.athlete?.photoUrl) ||
    normalizeText(user.coach?.photoUrl) ||
    normalizeText(user.organization?.photoUrl) ||
    normalizeText(user.vendor?.photoUrl);

  if (!candidate) return "";
  if (isS3Key(candidate)) return resolveMediaUrl(candidate);
  return candidate;
}

export async function mapFlaggedReview(item: any) {
  const author = item.authorUser || item.authorUserId || null;

  return {
    id: String(item._id),
    title: "Review",
    content: item.text || "",
    authorName: buildUserDisplayName(author) || "Unknown user",
    authorRole: formatRoleLabel(item.authorRole || author?.role) || "Unknown",
    authorAvatarUrl: await resolveUserAvatar(author),
    status: item.moderation?.state === "approved" ? "approved" : "pending",
    moderationState: item.moderation?.state || "pending",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
