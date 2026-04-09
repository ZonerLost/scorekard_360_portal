import mongoose, { Schema } from "mongoose";
import { CAMPAIGN_STATUSES } from "./campaigns.types";

const campaignSchema = new Schema(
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
    link: {
      type: String,
      required: true,
      trim: true,
    },
    sport: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    region: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    bannerKey: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: CAMPAIGN_STATUSES,
      default: "pending",
      index: true,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    reviewNotes: {
      type: String,
      default: "",
      trim: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    lastSubmittedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },
  },
  { timestamps: true },
);

campaignSchema.index({ ownerId: 1, deletedAt: 1, updatedAt: -1 });
campaignSchema.index({ ownerId: 1, status: 1, updatedAt: -1 });
campaignSchema.index({
  heading: "text",
  link: "text",
  sport: "text",
  region: "text",
});

export type CampaignSchemaType = mongoose.InferSchemaType<typeof campaignSchema>;
export type CampaignDocument = mongoose.HydratedDocument<CampaignSchemaType>;
export type CampaignModelType = mongoose.Model<CampaignSchemaType>;

const Campaign =
  (mongoose.models.Campaign as CampaignModelType) ||
  mongoose.model<CampaignSchemaType>("Campaign", campaignSchema);

export default Campaign;
