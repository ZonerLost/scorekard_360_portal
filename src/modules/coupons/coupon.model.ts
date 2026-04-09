import mongoose, { Schema } from "mongoose";

const couponSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    heading: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    discountPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    pointsRequired: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true },
);

couponSchema.index({ ownerId: 1, deletedAt: 1, updatedAt: -1 });
couponSchema.index(
  { ownerId: 1, code: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);
couponSchema.index({
  heading: "text",
  code: "text",
  description: "text",
});

export type CouponSchemaType = mongoose.InferSchemaType<typeof couponSchema>;
export type CouponDocument = mongoose.HydratedDocument<CouponSchemaType>;
export type CouponModelType = mongoose.Model<CouponSchemaType>;

const Coupon =
  (mongoose.models.Coupon as CouponModelType) ||
  mongoose.model<CouponSchemaType>("Coupon", couponSchema);

export default Coupon;
