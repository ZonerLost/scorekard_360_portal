import mongoose, { Schema } from "mongoose";

const faqSchema = new Schema(
  {
    question: {
      type: String,
      required: true,
      trim: true,
      maxlength: 240,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    category: {
      type: String,
      enum: ["Programs", "Coach", "Parent", "Athlete"],
      required: true,
      index: true,
    },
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

faqSchema.index({ category: 1, deletedAt: 1, updatedAt: -1 });
faqSchema.index({
  question: "text",
  answer: "text",
  category: "text",
});

const FAQ =
  (mongoose.models.FAQ as mongoose.Model<any>) ||
  mongoose.model("FAQ", faqSchema);

export default FAQ;

