const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const DEFAULT_ADMIN_EMAIL = "scoredkard@admin.com";
const DEFAULT_ADMIN_PASSWORD = "Admin@123!!";
const PASSWORD_SALT_ROUNDS = 10;
const USERS_COLLECTION = "users";

function getAdminCredentials() {
  const email = String(
    process.env.ADMIN_SEED_EMAIL || DEFAULT_ADMIN_EMAIL,
  ).trim().toLowerCase();
  const password = String(
    process.env.ADMIN_SEED_PASSWORD || DEFAULT_ADMIN_PASSWORD,
  );

  if (!email) {
    throw new Error("ADMIN_SEED_EMAIL is required.");
  }

  if (password.length < 8) {
    throw new Error("ADMIN_SEED_PASSWORD must be at least 8 characters.");
  }

  return { email, password };
}

function buildAuthState() {
  return {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };
}

async function upsertAdmin() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) {
    throw new Error("MONGO_URI is not set.");
  }

  const { email, password } = getAdminCredentials();

  await mongoose.connect(mongoUri);

  const users = mongoose.connection.collection(USERS_COLLECTION);
  const existingUser = await users.findOne({ email });

  if (existingUser && existingUser.role !== "admin") {
    throw new Error(
      `Cannot create admin. The email "${email}" is already used by role "${existingUser.role}".`,
    );
  }

  const now = new Date();
  const passwordHash = await bcrypt.hash(
    password,
    await bcrypt.genSalt(PASSWORD_SALT_ROUNDS),
  );

  const baseFields = {
    email,
    role: "admin",
    passwordHash,
    isActive: true,
    isEmailVerified: true,
    refreshTokenHash: null,
    emailVerification: buildAuthState(),
    passwordReset: buildAuthState(),
    firstName: null,
    lastName: null,
    displayName: "Scorekard Admin",
    avatarUrl: null,
    suspendedAt: null,
    suspensionReason: null,
    admin: { permissions: ["*"] },
    updatedAt: now,
  };

  if (existingUser) {
    await users.updateOne(
      { _id: existingUser._id },
      {
        $set: baseFields,
      },
    );

    return {
      action: "updated",
      adminId: String(existingUser._id),
      email,
    };
  }

  const createdAdmin = await users.insertOne({
    ...baseFields,
    createdAt: now,
  });

  return {
    action: "created",
    adminId: String(createdAdmin.insertedId),
    email,
  };
}

async function main() {
  try {
    const result = await upsertAdmin();
    console.log(
      `[create:admin] ${result.action} admin ${result.email} (${result.adminId})`,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown admin seed failure.";
    console.error(`[create:admin] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
