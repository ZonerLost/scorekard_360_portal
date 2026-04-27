import mongoose, { Schema } from "mongoose";

export type ProgramType = "club" | "team" | "league";
export type ProgramStatus = "draft" | "published";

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

const coachSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    photoKey: { type: String, default: null },
    email: { type: String, default: null },
    sport: { type: String, default: null },
    experienceYears: { type: Number, default: 0 },
    description: { type: String, default: "" },
    certifications: { type: [String], default: [] },
    specializations: { type: [String], default: [] },
    currentTeams: { type: [String], default: [] },
    achievements: { type: [String], default: [] },
    registrationDate: { type: Date, default: null },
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

const scheduleItemSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["practice", "game", "event", "tryout"],
      required: true,
    },
    title: { type: String, default: "" },
    dayOfWeek: { type: String, default: "" },
    startTime: { type: String, default: "" },
    endTime: { type: String, default: "" },
    date: { type: Date, default: null },
    locationText: { type: String, default: "" },
    posterKey: { type: String, default: null },
    description: { type: String, default: "" },
  },
  { _id: false },
);

const pricingItemSchema = new Schema(
  {
    category: { type: String, required: true },
    price: { type: Number, required: true },
    currency: { type: String, default: "USD" },
    notes: { type: String, default: "" },
  },
  { _id: false },
);

const faqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false },
);

const highlightSchema = new Schema(
  {
    title: { type: String, required: true },
    summary: { type: String, default: "" },
    mediaKey: { type: String, default: null },
    publishedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const ratingAggSchema = new Schema(
  {
    overallAvg: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    categoryAverages: { type: Object, default: {} },
  },
  { _id: false },
);

const programSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    name: { type: String, required: true, trim: true },

    // Canonical card field
    type: { type: String, enum: ["club", "team", "league"], required: true },
    // Backward-compatible alias used by existing code.
    programType: { type: String, enum: ["club", "team", "league"], required: true },

    // Canonical field for multi-sport experiences.
    sports: { type: [String], default: [], index: true },
    // Backward-compatible single sport field.
    sport: { type: String, default: "", index: true },

    ageGroups: { type: [String], default: [], index: true },
    tags: { type: [String], default: [] },

    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      index: true,
    },

    addressLine: { type: String, default: "" },
    city: { type: String, default: "", index: true },
    state: { type: String, default: "" },
    postcode: { type: String, default: "", index: true },
    postalCode: { type: String, default: "", index: true },
    country: { type: String, default: "US" },

    location: { type: geoPointSchema, required: true },

    // Canonical cover/media keys expected by UI cards.
    coverKey: { type: String, default: null },
    mediaKeys: { type: [String], default: [] },

    // Separate thumbnail key (card image, may differ from full cover).
    thumbnailKey: { type: String, default: null },

    // Backward-compatible aliases.
    heroImageKey: { type: String, default: null },

    about: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    supportEmail: { type: String, default: "" },

    facilityMedia: { type: [mediaItemSchema], default: [] },
    headCoach: { type: coachSchema, default: null },
    media: { type: [mediaItemSchema], default: [] },
    schedule: { type: [scheduleItemSchema], default: [] },
    pricing: { type: [pricingItemSchema], default: [] },
    faqs: { type: [faqSchema], default: [] },
    highlights: { type: [highlightSchema], default: [] },

    verified: { type: Boolean, default: false, index: true },
    ratingAgg: { type: ratingAggSchema, default: () => ({}) },
    ratingAvg: { type: Number, default: 0, index: true },
    ratingCount: { type: Number, default: 0 },

    followersCount: { type: Number, default: 0 },
    profileViews: { type: Number, default: 0 },
    lastActivityAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

programSchema.index({ location: "2dsphere" });
programSchema.index({ sports: 1, type: 1, status: 1 });
programSchema.index({ name: "text", city: "text", postcode: "text", postalCode: "text" });

const Program = (mongoose.models.Program || mongoose.model("Program", programSchema)) as mongoose.Model<any>;
export default Program;
