/**
 * seed-vendor-notifications.js
 *
 * Seeds a realistic mix of notifications a vendor would receive in production
 * (campaign approved/rejected, sponsorship request resolved, verification
 * status, system update). Renders immediately in the sponsor-portal Topbar
 * bell dropdown.
 *
 * Idempotent — removes previously-seeded rows (tagged meta.seedTag) before
 * inserting fresh ones.
 *
 * Usage:
 *   # Target a specific vendor:
 *   VENDOR_NOTIFICATION_EMAIL=vendor@example.com npm run seed:vendor-notifications
 *
 *   # Default: seeds the first active vendor found in the DB.
 *   npm run seed:vendor-notifications
 */

const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const NOTIFICATIONS_COLLECTION = "notifications";
const SEED_TAG = "vendor-notification-seed";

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
  return String(process.env.VENDOR_NOTIFICATION_EMAIL || "").trim().toLowerCase();
}

function buildSeedNotifications(userId) {
  return [
    {
      userId,
      type: "system",
      title: "Campaign approved",
      message:
        "Future Stars Sportswear has been approved and is now live for athletes to see.",
      imageKey: null,
      entityType: "system",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "campaign-approved",
        status: "active",
      },
      createdAt: minutesAgo(8),
      updatedAt: minutesAgo(8),
    },
    {
      userId,
      type: "system",
      title: "Campaign rejected",
      message:
        'Exclusive 50% off was rejected: Banner image does not meet brand safety guidelines. Please update and resubmit.',
      imageKey: null,
      entityType: "system",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "campaign-rejected",
        status: "rejected",
        notes:
          "Banner image does not meet brand safety guidelines. Please update and resubmit.",
      },
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(3),
    },
    {
      userId,
      type: "link_accepted",
      title: "Sponsorship request approved",
      message:
        "Your sponsorship request for Future Stars Soccer Academy was approved. Your brand is now shown on their profile.",
      imageKey: null,
      entityType: "program",
      entityId: null,
      isRead: false,
      readAt: null,
      meta: {
        seedTag: SEED_TAG,
        seedKey: "sponsorship-approved",
        status: "sponsored",
      },
      createdAt: hoursAgo(10),
      updatedAt: hoursAgo(10),
    },
    {
      userId,
      type: "link_request",
      title: "Sponsorship request rejected",
      message:
        "Your sponsorship request for NextGen Basketball Club was rejected. You can request again with updated details.",
      imageKey: null,
      entityType: "program",
      entityId: null,
      isRead: true,
      readAt: hoursAgo(20),
      meta: {
        seedTag: SEED_TAG,
        seedKey: "sponsorship-rejected",
        status: "rejected",
      },
      createdAt: daysAgo(1),
      updatedAt: hoursAgo(20),
    },
    {
      userId,
      type: "verification_status",
      title: "Vendor verification approved",
      message:
        "Your vendor account has been verified by our team. You can now publish campaigns and request sponsorships.",
      imageKey: null,
      entityType: "user",
      entityId: null,
      isRead: true,
      readAt: daysAgo(2),
      meta: {
        seedTag: SEED_TAG,
        seedKey: "verification-approved",
        status: "approved",
      },
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      userId,
      type: "system_update",
      title: "New: bulk sponsorship requests",
      message:
        "You can now request to sponsor multiple programs in one go from the Sponsored Programs workspace.",
      imageKey: null,
      entityType: "system",
      entityId: null,
      isRead: true,
      readAt: daysAgo(4),
      meta: {
        seedTag: SEED_TAG,
        seedKey: "system-update",
      },
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
  ];
}

async function findVendor(users) {
  const email = getTargetEmail();

  if (email) {
    const user = await users.findOne(
      { email, role: "vendor" },
      { projection: { _id: 1, email: 1, displayName: 1, "vendor.businessName": 1 } },
    );

    if (!user?._id) {
      throw new Error(
        `Vendor with email "${email}" was not found. Register the vendor first or clear VENDOR_NOTIFICATION_EMAIL to auto-pick.`,
      );
    }

    return user;
  }

  const user = await users.findOne(
    { role: "vendor", isActive: true, suspendedAt: null },
    {
      projection: { _id: 1, email: 1, displayName: 1, "vendor.businessName": 1 },
      sort: { createdAt: -1 },
    },
  );

  if (!user?._id) {
    throw new Error(
      "No active vendor found in the users collection. Register a vendor first (or pass VENDOR_NOTIFICATION_EMAIL).",
    );
  }

  return user;
}

async function seedVendorNotifications() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) {
    throw new Error("MONGO_URI is not set.");
  }

  await mongoose.connect(mongoUri);

  const users = mongoose.connection.collection(USERS_COLLECTION);
  const notifications = mongoose.connection.collection(NOTIFICATIONS_COLLECTION);

  const vendor = await findVendor(users);

  await notifications.deleteMany({
    userId: vendor._id,
    "meta.seedTag": SEED_TAG,
  });

  const payload = buildSeedNotifications(vendor._id);
  const result = await notifications.insertMany(payload);

  return {
    vendorId: String(vendor._id),
    email: vendor.email,
    businessName:
      String(vendor?.vendor?.businessName || vendor?.displayName || "").trim() ||
      "(unnamed vendor)",
    insertedCount: Object.keys(result.insertedIds).length,
  };
}

async function main() {
  try {
    const result = await seedVendorNotifications();
    console.log(
      `[seed:vendor-notifications] inserted ${result.insertedCount} notifications for ${result.email} (${result.businessName}) [${result.vendorId}]`,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown vendor notification seed failure.";
    console.error(`[seed:vendor-notifications] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
