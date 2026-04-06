import mongoose, { Schema } from "mongoose";
import { SPONSOR_STATUSES } from "./sponsors.types";

const sponsorContactSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const sponsorSchema = new Schema(
  {
    campaignName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    subtitle: { type: String, default: "", trim: true },
    campaignLink: { type: String, required: true, trim: true },

    programId: {
      type: Schema.Types.ObjectId,
      ref: "Program",
      required: true,
      index: true,
    },
    programName: { type: String, required: true, trim: true, index: true },

    contact: { type: sponsorContactSchema, required: true },

    category: { type: String, default: "", trim: true, index: true },
    region: { type: String, default: "", trim: true, index: true },

    logoKey: { type: String, default: null },
    bannerKey: { type: String, default: null },

    status: {
      type: String,
      enum: SPONSOR_STATUSES,
      default: "pending",
      index: true,
    },
    clicks: { type: Number, default: 0 },

    reviewNotes: { type: String, default: "", trim: true },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: { type: Date, default: null },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

sponsorSchema.index({ deletedAt: 1, status: 1, updatedAt: -1 });
sponsorSchema.index({
  campaignName: "text",
  programName: "text",
  category: "text",
  region: "text",
  "contact.name": "text",
});

const Sponsor =
  (mongoose.models.Sponsor as mongoose.Model<any>) ||
  mongoose.model("Sponsor", sponsorSchema);

export default Sponsor;
