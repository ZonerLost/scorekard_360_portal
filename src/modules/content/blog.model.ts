import mongoose, { Schema } from "mongoose";

const blogSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20000,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
      index: true,
    },
    thumbnailKey: { type: String, default: null },
    thumbnailExternalUrl: { type: String, default: null },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

blogSchema.index({ status: 1, deletedAt: 1, updatedAt: -1 });
blogSchema.index({
  title: "text",
  description: "text",
  content: "text",
});

const Blog =
  (mongoose.models.Blog as mongoose.Model<any>) ||
  mongoose.model("Blog", blogSchema);

export default Blog;

