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
    },
    passwordHash: { type: String, default: null },

    // discriminator key
    role: { type: String, enum: ROLES, required: true, index: true },

    isActive: { type: Boolean, default: true, index: true },
    isEmailVerified: { type: Boolean, default: false, index: true },

    refreshTokenHash: { type: String, default: null },

    emailVerification: { type: EmailVerificationSchema, default: () => ({}) },
    passwordReset: { type: PasswordResetSchema, default: () => ({}) },

    firstName: { type: String, default: null, trim: true },
    lastName: { type: String, default: null, trim: true },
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

BaseUserSchema.index({ role: 1, isActive: 1 });
BaseUserSchema.index({ email: 1 }, { unique: true });
BaseUserSchema.index({ displayName: 1 });
BaseUserSchema.index({ "athlete.linkedParent": 1 });
BaseUserSchema.index({ "parent.linkedAthletes": 1 });
BaseUserSchema.index({
  "parent.athleteRequests.athleteId": 1,
  "parent.athleteRequests.status": 1,
});
BaseUserSchema.index({
  "athlete.parentRequests.parentId": 1,
  "athlete.parentRequests.status": 1,
});

const existingUserModel = mongoose.models.User as
  | mongoose.Model<any>
  | undefined;

export const UserModel: mongoose.Model<any> =
  existingUserModel || mongoose.model("User", BaseUserSchema);

/**
 * ===========================
 * Parent discriminator
 * ===========================
 */
const ParentSchema = new Schema({
  parent: {
    fullName: { type: String, default: null },
    gender: { type: String, default: null },
    cityLocation: { type: String, default: null },
    photoUrl: { type: String, default: null },
    bio: { type: String, default: null },

    interests: { type: [String], default: [] },
    sportInterests: { type: [String], default: [] },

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

    linkedAthletes: [{ type: Schema.Types.ObjectId, ref: "User", index: true }],

    athleteRequests: [
      {
        athleteId: { type: Schema.Types.ObjectId, ref: "User" },
        status: { type: String, enum: LINK_STATUS, default: "requested" },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
});

const parentDiscriminatorName = "parent";

export const ParentUserModel =
  UserModel.discriminators?.[parentDiscriminatorName] ||
  UserModel.discriminator(parentDiscriminatorName, ParentSchema);

/**
 * ===========================
 * Athlete discriminator
 * ===========================
 */
const AthleteSchema = new Schema({
  athlete: {
    fullName: { type: String, default: null },
    gender: { type: String, default: null },
    cityLocation: { type: String, default: null },
    photoUrl: { type: String, default: null },
    bio: { type: String, default: null },

    dob: { type: Date, default: null }, // must be 13+
    sport: { type: String, default: null },
    position: { type: String, default: null },
    achievementsText: { type: String, default: null },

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
      inviteTokenHash: { type: String, default: null },
      inviteExpiresAt: { type: Date, default: null },
      invitedAt: { type: Date, default: null },
    },
  },
});

const athleteDiscriminatorName = "athlete";

export const AthleteUserModel =
  UserModel.discriminators?.[athleteDiscriminatorName] ||
  UserModel.discriminator(athleteDiscriminatorName, AthleteSchema);

/**
 * ===========================
 * Coach discriminator
 * ===========================
 */
const CoachSchema = new Schema({
  coach: {
    fullName: { type: String, default: null },
    gender: { type: String, default: null },
    cityLocation: { type: String, default: null },
    photoUrl: { type: String, default: null },
    bio: { type: String, default: null },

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

    sports: { type: [String], default: [] },
    specializations: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0 },
    certifications: { type: [String], default: [] },
    currentTeams: { type: [String], default: [] },
    achievements: { type: [String], default: [] },

    onboarding: {
      step: { type: Number, default: 0 },
      completed: { type: Boolean, default: false },
    },
  },
});

const coachDiscriminatorName = "coach";

export const CoachUserModel =
  UserModel.discriminators?.[coachDiscriminatorName] ||
  UserModel.discriminator(coachDiscriminatorName, CoachSchema);

/**
 * ===========================
 * Organization discriminator
 * ===========================
 */
const OrganizationSchema = new Schema({
  organization: {
    name: { type: String, default: null },
    cityLocation: { type: String, default: null },
    photoUrl: { type: String, default: null },
    bio: { type: String, default: null },
    contactNumber: { type: String, default: null },
    category: { type: String, default: null },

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

    onboarding: {
      step: { type: Number, default: 0 },
      completed: { type: Boolean, default: false },
    },
  },
});

const organizationDiscriminatorName = "organization";

export const OrganizationUserModel =
  UserModel.discriminators?.[organizationDiscriminatorName] ||
  UserModel.discriminator(organizationDiscriminatorName, OrganizationSchema);

/**
 * ===========================
 * Vendor discriminator
 * ===========================
 */
const VendorSchema = new Schema({
  vendor: {
    businessName: { type: String, default: null },
    contactNumber: { type: String, default: null },
    sport: { type: String, default: null },
    cityLocation: { type: String, default: null },
    photoUrl: { type: String, default: null },
    bio: { type: String, default: null },
    phoneNumber: { type: String, default: null },
    category: { type: String, default: null },

    verification: {
      status: {
        type: String,
        enum: VERIFICATION_STATUS,
        default: "none",
        index: true,
      },
      documentUrls: { type: [String], default: [] },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      notes: { type: String, default: null },
    },

    onboarding: {
      step: { type: Number, default: 0 },
      completed: { type: Boolean, default: false },
    },
  },
});

const vendorDiscriminatorName = "vendor";

export const VendorUserModel =
  UserModel.discriminators?.[vendorDiscriminatorName] ||
  UserModel.discriminator(vendorDiscriminatorName, VendorSchema);

/**
 * ===========================
 * Admin discriminator
 * ===========================
 */
const AdminSchema = new Schema({
  admin: {
    permissions: { type: [String], default: ["*"] },
  },
});

const adminDiscriminatorName = "admin";

export const AdminUserModel =
  UserModel.discriminators?.[adminDiscriminatorName] ||
  UserModel.discriminator(adminDiscriminatorName, AdminSchema);
