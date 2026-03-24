import mongoose, { Schema } from "mongoose";

const notificationSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    type: {
      type: String,
      required: true,
      index: true,
      enum: [
        "system",
        "program_update",
        "provider_update",
        "review_response",
        "review_moderated",
        "verification_status",
        "link_request",
        "link_accepted",
        "account_status",
      ],
    },

    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    imageKey: { type: String, default: null },

    entityType: {
      type: String,
      default: null,
      enum: ["program", "provider", "review", "user", "system", null],
    },

    entityId: { type: Schema.Types.ObjectId, default: null },

    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },

    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;
