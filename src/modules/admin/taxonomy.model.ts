import mongoose, { Schema } from "mongoose";

const taxonomySchema = new Schema(
  {
    kind: {
      type: String,
      enum: ["sport", "ageGroup"],
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    icon: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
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

taxonomySchema.index({ kind: 1, deletedAt: 1, updatedAt: -1 });
taxonomySchema.index(
  { kind: 1, normalizedName: 1 },
  {
    unique: true,
    partialFilterExpression: { deletedAt: null },
  },
);

const Taxonomy =
  (mongoose.models.AdminTaxonomy as mongoose.Model<any>) ||
  mongoose.model("AdminTaxonomy", taxonomySchema);

export default Taxonomy;
