import mongoose, { Schema } from "mongoose";
import {
  ROLES,
  VERIFICATION_STATUS,
  VISIBILITY,
  LINK_STATUS,
} from "../../shared/constants/roles";

const EmailVerificationSchema = new Schema(
  {
    codeHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: null },
    resendCount: { type: Number, default: 0 },
  },
  { _id: false },
);

const PasswordResetSchema = new Schema(
  {
    codeHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: null },
    resendCount: { type: Number, default: 0 },
  },
  { _id: false },
);

const BaseUserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, default: null },

    // discriminator key
    role: { type: String, enum: ROLES, required: true, index: true },

    isActive: { type: Boolean, default: true, index: true },
    isEmailVerified: { type: Boolean, default: false, index: true },

    refreshTokenHash: { type: String, default: null },

    emailVerification: { type: EmailVerificationSchema, default: () => ({}) },
    passwordReset: { type: PasswordResetSchema, default: () => ({}) },

    displayName: { type: String, default: null },
    avatarUrl: { type: String, default: null },

    suspendedAt: { type: Date, default: null },
    suspensionReason: { type: String, default: null },
  },
  {
    timestamps: true,
    discriminatorKey: "role",
  },
);

BaseUserSchema.index({ email: 1 }, { unique: true });
BaseUserSchema.index({ role: 1, isActive: 1 });

export const UserModel =
  mongoose.models.User || mongoose.model("User", BaseUserSchema);

/**
 * ===========================
 * Parent discriminator
 * ===========================
 */
const ParentSchema = new Schema(
  {
    parent: {
      fullName: { type: String, default: null },
      gender: { type: String, default: null },
      cityLocation: { type: String, default: null },
      photoUrl: { type: String, default: null },

      interests: { type: [String], default: [] },

      onboarding: {
        step: { type: Number, default: 0 }, // 0..4
        completed: { type: Boolean, default: false },
      },

      verification: {
        status: {
          type: String,
          enum: VERIFICATION_STATUS,
          default: "none",
          index: true,
        },
        documentUrl: { type: String, default: null },
        submittedAt: { type: Date, default: null },
        reviewedAt: { type: Date, default: null },
        notes: { type: String, default: null },
      },

      linkedAthletes: [
        { type: Schema.Types.ObjectId, ref: "User", index: true },
      ],

      athleteRequests: [
        {
          athleteId: { type: Schema.Types.ObjectId, ref: "User" },
          status: { type: String, enum: LINK_STATUS, default: "requested" },
          createdAt: { type: Date, default: Date.now },
        },
      ],
    },
  },
  { timestamps: false },
);

export const ParentUserModel =
  mongoose.models.ParentUser || UserModel.discriminator("parent", ParentSchema);

/**
 * ===========================
 * Athlete discriminator
 * ===========================
 */
const AthleteSchema = new Schema(
  {
    athlete: {
      fullName: { type: String, default: null },
      gender: { type: String, default: null },
      cityLocation: { type: String, default: null },
      photoUrl: { type: String, default: null },

      dob: { type: Date, default: null }, // must be 13+
      sport: { type: String, default: null },
      position: { type: String, default: null },

      privacy: {
        location: { type: String, enum: VISIBILITY, default: "private" },
        positions: { type: String, enum: VISIBILITY, default: "private" },
        achievements: { type: String, enum: VISIBILITY, default: "private" },
        badges: { type: String, enum: VISIBILITY, default: "private" },
        following: { type: String, enum: VISIBILITY, default: "public" },
        reviews: { type: String, enum: VISIBILITY, default: "public" },
      },

      onboarding: {
        step: { type: Number, default: 0 }, // 0..5
        completed: { type: Boolean, default: false },
      },

      verification: {
        status: {
          type: String,
          enum: VERIFICATION_STATUS,
          default: "none",
          index: true,
        },
        documentUrl: { type: String, default: null },
        submittedAt: { type: Date, default: null },
        reviewedAt: { type: Date, default: null },
        notes: { type: String, default: null },
      },

      linkedParent: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true,
      },

      parentRequests: [
        {
          parentId: { type: Schema.Types.ObjectId, ref: "User" },
          status: { type: String, enum: LINK_STATUS, default: "requested" },
          createdAt: { type: Date, default: Date.now },
        },
      ],

      invited: {
        isInvited: { type: Boolean, default: false },
        invitedByParentId: {
          type: Schema.Types.ObjectId,
          ref: "User",
          default: null,
        },
      },
    },
  },
  { timestamps: false },
);

export const AthleteUserModel =
  mongoose.models.AthleteUser ||
  UserModel.discriminator("athlete", AthleteSchema);

/**
 * ===========================
 * Admin discriminator
 * ===========================
 */
const AdminSchema = new Schema(
  {
    admin: {
      permissions: { type: [String], default: ["*"] },
    },
  },
  { timestamps: false },
);

export const AdminUserModel =
  mongoose.models.AdminUser || UserModel.discriminator("admin", AdminSchema);
