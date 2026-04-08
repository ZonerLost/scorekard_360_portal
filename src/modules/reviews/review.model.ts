import mongoose, { Schema } from "mongoose";

const mediaSchema = new Schema(
  {
    type: { type: String, enum: ["photo", "video"], required: true },
    url: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const coachResponseSchema = new Schema(
  {
    text: { type: String, required: true, trim: true },
    respondedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    respondedAt: { type: Date, required: true, default: Date.now },
    updatedAt: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const moderationSchema = new Schema(
  {
    state: {
      type: String,
      enum: ["pending", "approved", "rejected", "flagged"],
      default: "pending",
      index: true,
    },
    reason: { type: String, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { _id: false },
);

const reviewSchema = new Schema(
  {
    targetType: {
      type: String,
      enum: ["program", "provider"],
      required: true,
      default: "program",
      index: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    // Program-specific shortcut for queue/list/index performance.
    programId: {
      type: Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    authorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorRole: {
      type: String,
      enum: ["parent", "athlete"],
      required: true,
      index: true,
    },

    athleteId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    ratings: {
      type: Object,
      default: {},
    },
    overallRating: {
      type: Number,
      default: 0,
      index: true,
    },

    // Backward-compatible alias field.
    overall: {
      type: Number,
      default: 0,
    },

    text: { type: String, required: true, trim: true },
    media: { type: [mediaSchema], default: [] },

    anonymous: { type: Boolean, default: false },
    commentsEnabled: { type: Boolean, default: true },

    coachResponse: { type: coachResponseSchema, default: null },
    moderation: { type: moderationSchema, default: () => ({}) },

    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

reviewSchema.index({ programId: 1, "moderation.state": 1, createdAt: -1 });
reviewSchema.index(
  { authorUserId: 1, programId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      programId: { $type: "objectId" },
      deletedAt: null,
    },
  },
);
reviewSchema.index({ "moderation.state": 1, updatedAt: -1 });

const Review = (mongoose.models.Review || mongoose.model("Review", reviewSchema)) as mongoose.Model<any>;
export default Review;
