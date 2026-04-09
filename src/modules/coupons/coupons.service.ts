import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { UserModel } from "../users/user.model";
import Coupon, { type CouponDocument } from "./coupon.model";
import {
  buildCouponsFilter,
  buildDescription,
  mapCoupon,
  normalizeCouponCode,
  normalizeDiscountPercent,
  normalizePointsRequired,
  normalizeRequiredText,
  parsePaging,
  toObjectId,
} from "./coupons.utils";
import type {
  CouponRecord,
  CouponsListQuery,
  CreateCouponDTO,
  UpdateCouponDTO,
} from "./coupons.types";

async function getVendorIdentity(ownerId: string) {
  const vendor = await UserModel.findById(ownerId)
    .select("displayName vendor.businessName role")
    .lean();

  if (!vendor || vendor.role !== "vendor") {
    throw new AppError("Vendor not found", 404, ERRORS.NOT_FOUND);
  }

  return {
    sponsorName:
      String(vendor.displayName || "").trim() ||
      String(vendor.vendor?.businessName || "").trim() ||
      "this sponsor",
  };
}

async function getOwnedCouponDoc(
  ownerId: string,
  couponId: string,
): Promise<CouponDocument> {
  const doc = (await Coupon.findOne({
    _id: toObjectId(couponId, "id"),
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  })) as CouponDocument | null;

  if (!doc) {
    throw new AppError("Coupon not found", 404, ERRORS.NOT_FOUND);
  }

  return doc;
}

function isDuplicateKeyError(err: unknown) {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export async function listCoupons(ownerId: string, query: CouponsListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildCouponsFilter(ownerId, query);

  const [items, total] = await Promise.all([
    Coupon.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    Coupon.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit) || 1,
    items: (items as CouponRecord[]).map(mapCoupon),
  };
}

export async function getCouponById(ownerId: string, couponId: string) {
  const item = (await Coupon.findOne({
    _id: toObjectId(couponId, "id"),
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  }).lean()) as CouponRecord | null;

  if (!item) {
    throw new AppError("Coupon not found", 404, ERRORS.NOT_FOUND);
  }

  return mapCoupon(item);
}

export async function createCoupon(ownerId: string, dto: CreateCouponDTO) {
  const vendor = await getVendorIdentity(ownerId);

  try {
    const doc = await Coupon.create({
      ownerId: toObjectId(ownerId, "ownerId"),
      heading: normalizeRequiredText(dto.heading, "heading"),
      discountPercent: normalizeDiscountPercent(dto.discountPercent),
      code: normalizeCouponCode(dto.code),
      pointsRequired: normalizePointsRequired(dto.pointsRequired),
      description: buildDescription({
        description: dto.description,
        discountPercent: normalizeDiscountPercent(dto.discountPercent),
        sponsorName: vendor.sponsorName,
      }),
    });

    return getCouponById(ownerId, String(doc._id));
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(
        "Coupon code already exists",
        409,
        ERRORS.CONFLICT,
      );
    }
    throw err;
  }
}

export async function updateCoupon(
  ownerId: string,
  couponId: string,
  dto: UpdateCouponDTO,
) {
  const [coupon, vendor] = await Promise.all([
    getOwnedCouponDoc(ownerId, couponId),
    getVendorIdentity(ownerId),
  ]);

  if (dto.heading !== undefined) {
    coupon.heading = normalizeRequiredText(dto.heading, "heading");
  }
  if (dto.discountPercent !== undefined) {
    coupon.discountPercent = normalizeDiscountPercent(dto.discountPercent);
  }
  if (dto.code !== undefined) {
    coupon.code = normalizeCouponCode(dto.code);
  }
  if (dto.pointsRequired !== undefined) {
    coupon.pointsRequired = normalizePointsRequired(dto.pointsRequired);
  }

  if (
    dto.description !== undefined ||
    dto.discountPercent !== undefined
  ) {
    coupon.description = buildDescription({
      description: dto.description ?? coupon.description,
      discountPercent:
        dto.discountPercent !== undefined
          ? normalizeDiscountPercent(dto.discountPercent)
          : coupon.discountPercent,
      sponsorName: vendor.sponsorName,
    });
  }

  try {
    await coupon.save();
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(
        "Coupon code already exists",
        409,
        ERRORS.CONFLICT,
      );
    }
    throw err;
  }

  return getCouponById(ownerId, String(coupon._id));
}

export async function deleteCoupon(ownerId: string, couponId: string) {
  const coupon = await getOwnedCouponDoc(ownerId, couponId);
  coupon.deletedAt = new Date();
  await coupon.save();

  return {
    deleted: true,
    id: String(coupon._id),
  };
}
