import mongoose, { Schema } from "mongoose";

const programFollowSchema = new Schema(
  {
    userId: {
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
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

programFollowSchema.index({ userId: 1, programId: 1 }, { unique: true });
programFollowSchema.index({ userId: 1, createdAt: -1 });
programFollowSchema.index({ programId: 1, createdAt: -1 });

export const ProgramFollowModel =
  (mongoose.models.ProgramFollow as mongoose.Model<any>) ||
  mongoose.model("ProgramFollow", programFollowSchema);

