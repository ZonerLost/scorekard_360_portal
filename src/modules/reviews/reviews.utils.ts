import { AppError } from "../../middlewares/error.middleware";
import type {
  ProgramReviewListQuery,
  ReviewCategoryRatings,
  ReviewModerationState,
} from "./reviews.types";

const VALID_SORTS = new Set(["top", "new"]);
const VALID_MODERATION_STATES = new Set([
  "pending",
  "approved",
  "rejected",
  "flagged",
]);

export function enforceMinText(text: string, minLen = 100): string {
  const normalized = String(text || "").trim();
  if (normalized.length < minLen) {
    throw new AppError(
      `text must be at least ${minLen} characters`,
      422,
      "VALIDATION_ERROR",
    );
  }

  return normalized;
}

export function normalizeRatings(ratings: unknown): ReviewCategoryRatings {
  const source = ratings as Record<string, unknown>;
  const normalized: ReviewCategoryRatings = {};

  for (const [key, rawValue] of Object.entries(source || {})) {
    const value = Number(rawValue);
    if (Number.isFinite(value) && value >= 0 && value <= 5) {
      normalized[key as keyof ReviewCategoryRatings] = value;
    }
  }

  if (!Object.keys(normalized).length) {
    throw new AppError("ratings are required", 422, "VALIDATION_ERROR");
  }

  return normalized;
}

export function computeOverallRating(ratings: ReviewCategoryRatings): number {
  const values = Object.values(ratings)
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0);

  if (!values.length) {
    throw new AppError(
      "At least one rating value is required",
      422,
      "VALIDATION_ERROR",
    );
  }

  const total = values.reduce((sum, value) => sum + value, 0);
  const avg = total / values.length;
  return Math.round(avg * 10) / 10;
}

export function parsePaging(q: { page?: number; limit?: number }) {
  const page = Math.max(1, Number(q.page || 1));
  const limit = Math.min(50, Math.max(1, Number(q.limit || 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function parseProgramSort(q: ProgramReviewListQuery): "top" | "new" {
  const normalized = String(q.sort || "").trim().toLowerCase();
  if (VALID_SORTS.has(normalized)) {
    return normalized as "top" | "new";
  }

  if (q.sortBy === "topRated") return "top";
  return "new";
}

export function parseModerationState(value: unknown):
  | ReviewModerationState
  | null {
  const normalized = String(value || "").trim().toLowerCase();
  if (!normalized) return null;

  if (!VALID_MODERATION_STATES.has(normalized)) {
    throw new AppError(
      "state must be pending|approved|rejected|flagged",
      422,
      "VALIDATION_ERROR",
    );
  }

  return normalized as ReviewModerationState;
}
