import mongoose, { Schema } from "mongoose";

const watchlistSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    targetType: {
      type: String,
      enum: ["program", "provider"],
      required: true,
      index: true,
    },
    targetId: { type: Schema.Types.ObjectId, required: true, index: true },
    kind: {
      type: String,
      enum: ["watchlist", "follow"],
      default: "watchlist",
      index: true,
    },
  },
  { timestamps: true },
);

watchlistSchema.index(
  { userId: 1, targetType: 1, targetId: 1, kind: 1 },
  { unique: true },
);
watchlistSchema.index({ userId: 1, kind: 1, createdAt: -1 });

const Watchlist =
  (mongoose.models.Watchlist || mongoose.model("Watchlist", watchlistSchema)) as mongoose.Model<any>;
export default Watchlist;
