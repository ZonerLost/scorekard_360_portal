import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import type { CouponRecord, CouponsListQuery } from "./coupons.types";

export function parsePaging(query: CouponsListQuery) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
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

export function normalizeCouponCode(value: unknown) {
  const normalized = normalizeRequiredText(value, "code")
    .toUpperCase()
    .replace(/\s+/g, "");

  if (!/^[A-Z0-9_-]{3,40}$/.test(normalized)) {
    throw new AppError(
      "code is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return normalized;
}

export function normalizeDiscountPercent(value: unknown) {
  const percent = Number(value);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new AppError(
      "discountPercent must be between 0 and 100",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
  return Math.round(percent * 100) / 100;
}

export function normalizePointsRequired(value: unknown) {
  const points = Number(value);
  if (!Number.isFinite(points) || points < 0) {
    throw new AppError(
      "pointsRequired must be a non-negative number",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }
  return Math.floor(points);
}

export function buildDescription(params: {
  description?: string;
  discountPercent: number;
  sponsorName?: string;
}) {
  const explicit = normalizeText(params.description);
  if (explicit) return explicit;

  const sponsor = normalizeText(params.sponsorName) || "this sponsor";
  return `Coupon to get ${params.discountPercent}% off on ${sponsor}`;
}

export function buildCouponsFilter(ownerId: string, query: CouponsListQuery) {
  const filter: Record<string, unknown> = {
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  };

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(q, "i");
    filter.$or = [{ heading: rx }, { code: rx }, { description: rx }];
  }

  return filter;
}

export function mapCoupon(item: CouponRecord) {
  return {
    id: String(item._id),
    heading: item.heading || "",
    discountPercent: Number(item.discountPercent || 0),
    code: item.code || "",
    pointsRequired: Number(item.pointsRequired || 0),
    description: item.description || "",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
