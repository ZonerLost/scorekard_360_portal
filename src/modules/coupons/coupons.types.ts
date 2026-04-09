import mongoose from "mongoose";

export type CouponsListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
};

export type CreateCouponDTO = {
  heading: string;
  discountPercent: number;
  code: string;
  pointsRequired: number;
  description?: string;
};

export type UpdateCouponDTO = Partial<CreateCouponDTO>;

export type CouponRecord = {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  heading: string;
  discountPercent: number;
  code: string;
  pointsRequired: number;
  description: string;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
