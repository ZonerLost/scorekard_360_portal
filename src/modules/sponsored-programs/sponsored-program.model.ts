import mongoose, { Schema } from "mongoose";
import { SPONSORED_PROGRAM_STATUSES } from "./sponsored-programs.types";

const sponsoredProgramSchema = new Schema(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    programId: {
      type: Schema.Types.ObjectId,
      ref: "Program",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: SPONSORED_PROGRAM_STATUSES,
      default: "pending",
      index: true,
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
    requestedAt: {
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

sponsoredProgramSchema.index({ ownerId: 1, deletedAt: 1, updatedAt: -1 });
sponsoredProgramSchema.index({ ownerId: 1, status: 1, updatedAt: -1 });
sponsoredProgramSchema.index(
  { ownerId: 1, programId: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);

export type SponsoredProgramSchemaType = mongoose.InferSchemaType<
  typeof sponsoredProgramSchema
>;
export type SponsoredProgramDocument =
  mongoose.HydratedDocument<SponsoredProgramSchemaType>;
export type SponsoredProgramModelType =
  mongoose.Model<SponsoredProgramSchemaType>;

const SponsoredProgram =
  (mongoose.models.SponsoredProgram as SponsoredProgramModelType) ||
  mongoose.model<SponsoredProgramSchemaType>(
    "SponsoredProgram",
    sponsoredProgramSchema,
  );

export default SponsoredProgram;
