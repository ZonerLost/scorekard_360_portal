import mongoose, { Schema } from "mongoose";

export type ProviderStatus = "draft" | "published";

const geoPointSchema = new Schema(
  {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (v: number[]) => Array.isArray(v) && v.length === 2,
        message: "coordinates must be [lng,lat]",
      },
    },
  },
  { _id: false },
);

const mediaItemSchema = new Schema(
  {
    type: { type: String, enum: ["photo", "video", "pdf"], required: true },
    key: { type: String, required: true },
    caption: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const providerSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      index: true,
    },

    displayName: { type: String, required: true, trim: true, index: true },

    // Canonical fields expected by provider cards.
    category: { type: String, default: "", index: true },
    bio: { type: String, default: "" },
    avatarKey: { type: String, default: null },

    // Backward-compatible aliases.
    title: { type: String, default: "" },
    description: { type: String, default: "" },

    verified: { type: Boolean, default: false, index: true },

    addressLine: { type: String, default: "" },
    city: { type: String, default: "", index: true },
    state: { type: String, default: "" },
    postcode: { type: String, default: "", index: true },
    postalCode: { type: String, default: "", index: true },
    country: { type: String, default: "US" },

    location: { type: geoPointSchema, required: true },

    categories: { type: [String], default: [], index: true },
    sports: { type: [String], default: [], index: true },
    ageGroups: { type: [String], default: [] },

    gallery: { type: [mediaItemSchema], default: [] },

    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    website: { type: String, default: "" },

    hoursText: { type: String, default: "" },

    ratingAvg: { type: Number, default: 0, index: true },
    ratingCount: { type: Number, default: 0 },

    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

providerSchema.index({ location: "2dsphere" });
providerSchema.index({ status: 1, verified: 1, ratingAvg: -1 });
providerSchema.index({
  displayName: "text",
  city: "text",
  postcode: "text",
  postalCode: "text",
  category: "text",
  categories: "text",
});

const Provider =
  (mongoose.models.Provider || mongoose.model("Provider", providerSchema)) as mongoose.Model<any>;
export default Provider;
