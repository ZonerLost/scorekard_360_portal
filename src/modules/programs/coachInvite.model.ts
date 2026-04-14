import mongoose, { Schema } from "mongoose";

const coachInviteSchema = new Schema(
  {
    programId: {
      type: Schema.Types.ObjectId,
      ref: "Program",
      required: true,
      index: true,
    },
    invitedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    invitedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    coachId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined"],
      default: "pending",
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

coachInviteSchema.index({ programId: 1, invitedEmail: 1, status: 1 });

const CoachInvite =
  (mongoose.models.CoachInvite ||
    mongoose.model("CoachInvite", coachInviteSchema)) as mongoose.Model<any>;

export default CoachInvite;
