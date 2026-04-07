const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const DEFAULT_ADMIN_EMAIL = "scoredkard@admin.com";
const USERS_COLLECTION = "users";
const NOTIFICATIONS_COLLECTION = "notifications";
const SEED_TAG = "admin-notification-seed";

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000);
}

function getTargetEmail() {
  return String(
    process.env.NOTIFICATION_SEED_EMAIL || DEFAULT_ADMIN_EMAIL,
  ).trim().toLowerCase();
}

function buildSeedNotifications(userId) {
  return [
    {
      userId,
      type: "user_registered",
      title: "New User Registration",
      message: "John Smith has registered as a new user and is waiting for review.",
      imageKey: null,
      entityType: "user",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "user-registered",
      },
      createdAt: minutesAgo(10),
      updatedAt: minutesAgo(10),
    },
    {
      userId,
      type: "verification_requested",
      title: "Program Verification Request",
      message:
        'Robert Wilson requested verification for "Summer Basketball Camp".',
      imageKey: null,
      entityType: "program",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "verification-requested",
        status: "pending",
      },
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
    {
      userId,
      type: "content_reported",
      title: "Content Reported",
      message: "A review comment was flagged for inappropriate language.",
      imageKey: null,
      entityType: "review",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "content-reported",
      },
      createdAt: hoursAgo(5),
      updatedAt: hoursAgo(5),
    },
    {
      userId,
      type: "system_update",
      title: "System Update Completed",
      message: "The latest platform maintenance update completed successfully.",
      imageKey: null,
      entityType: "system",
      entityId: null,
      isRead: true,
      readAt: hoursAgo(12),
      meta: {
        seedTag: SEED_TAG,
        seedKey: "system-update",
      },
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(12),
    },
    {
      userId,
      type: "coach_application",
      title: "New Coach Application",
      message: "Emily Rodriguez submitted a new coach application for approval.",
      imageKey: null,
      entityType: "user",
      entityId: null,
      isRead: true,
      readAt: daysAgo(1),
      meta: {
        seedTag: SEED_TAG,
        seedKey: "coach-application",
      },
      createdAt: daysAgo(1),
      updatedAt: daysAgo(1),
    },
    {
      userId,
      type: "review_submitted",
      title: "Review Needs Moderation",
      message: "A newly submitted review is waiting in the moderation queue.",
      imageKey: null,
      entityType: "review",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "review-submitted",
      },
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];
}

async function seedNotifications() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) {
    throw new Error("MONGO_URI is not set.");
  }

  const email = getTargetEmail();
  await mongoose.connect(mongoUri);

  const users = mongoose.connection.collection(USERS_COLLECTION);
  const notifications = mongoose.connection.collection(NOTIFICATIONS_COLLECTION);

  const adminUser = await users.findOne({ email, role: "admin" }, { projection: { _id: 1 } });

  if (!adminUser?._id) {
    throw new Error(
      `Admin "${email}" was not found. Run "npm run create:admin" first or change NOTIFICATION_SEED_EMAIL.`,
    );
  }

  await notifications.deleteMany({
    userId: adminUser._id,
    "meta.seedTag": SEED_TAG,
  });

  const payload = buildSeedNotifications(adminUser._id);
  const result = await notifications.insertMany(payload);

  return {
    adminId: String(adminUser._id),
    email,
    insertedCount: Object.keys(result.insertedIds).length,
  };
}

async function main() {
  try {
    const result = await seedNotifications();
    console.log(
      `[seed:notifications] inserted ${result.insertedCount} notifications for ${result.email} (${result.adminId})`,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown notification seed failure.";
    console.error(`[seed:notifications] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
