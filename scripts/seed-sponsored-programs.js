/**
 * seed-sponsored-programs.js
 *
 * Seeds data needed for the sponsor-portal Sponsored Programs workspace:
 *   1) Ensures a demo organization (program-owner) user exists.
 *   2) Seeds a diverse batch of published Programs attached to that owner
 *      so vendors can browse and request sponsorship via /sponsored-programs/catalog.
 *
 * Idempotent — safe to run multiple times.
 *
 * Usage: npm run seed:sponsored-programs
 */

const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const PROGRAMS_COLLECTION = "programs";
const PASSWORD_SALT_ROUNDS = 10;

const DEMO_ORG_EMAIL = String(
  process.env.DEMO_ORG_EMAIL || "demo-org@scorekard.dev",
).trim().toLowerCase();
const DEMO_ORG_PASSWORD = String(
  process.env.DEMO_ORG_PASSWORD || "DemoOrg@123!",
);
const DEMO_ORG_NAME = String(
  process.env.DEMO_ORG_NAME || "Future Stars Academy",
);

// ---------------------------------------------------------------------------
// Program templates
// ---------------------------------------------------------------------------

const PROGRAM_TEMPLATES = [
  {
    name: "Future Stars Soccer Academy",
    type: "club",
    sports: ["Soccer"],
    sport: "Soccer",
    ageGroups: ["Under 10", "Under 12"],
    city: "Los Angeles",
    state: "CA",
    country: "US",
    location: { type: "Point", coordinates: [-118.2437, 34.0522] },
    about:
      "Competitive youth soccer academy focusing on technical development, teamwork, and game intelligence.",
    ratingAgg: { overallAvg: 4.8, totalReviews: 124 },
    ratingAvg: 4.8,
    followersCount: 210,
    profileViews: 1120,
  },
  {
    name: "NextGen Basketball Club",
    type: "club",
    sports: ["Basketball"],
    sport: "Basketball",
    ageGroups: ["Under 14", "Under 16"],
    city: "New York",
    state: "NY",
    country: "US",
    location: { type: "Point", coordinates: [-74.006, 40.7128] },
    about:
      "High-performance basketball training program with a proven track record of placing athletes on college rosters.",
    ratingAgg: { overallAvg: 4.5, totalReviews: 86 },
    ratingAvg: 4.5,
    followersCount: 150,
    profileViews: 820,
  },
  {
    name: "City Sports Swimming Hub",
    type: "club",
    sports: ["Swimming"],
    sport: "Swimming",
    ageGroups: ["Under 8", "Under 10", "Under 12"],
    city: "Miami",
    state: "FL",
    country: "US",
    location: { type: "Point", coordinates: [-80.1918, 25.7617] },
    about:
      "Year-round competitive swim program with certified coaches, indoor pool, and national-level meet prep.",
    ratingAgg: { overallAvg: 4.7, totalReviews: 64 },
    ratingAvg: 4.7,
    followersCount: 140,
    profileViews: 690,
  },
  {
    name: "Vulcan Predators Football Team",
    type: "team",
    sports: ["Football"],
    sport: "Football",
    ageGroups: ["Under 14", "Under 16", "Under 18"],
    city: "Jacksonville",
    state: "FL",
    country: "US",
    location: { type: "Point", coordinates: [-81.6557, 30.3322] },
    about:
      "Elite youth football team competing regionally; strong emphasis on strength, discipline, and college prep.",
    ratingAgg: { overallAvg: 4.6, totalReviews: 98 },
    ratingAvg: 4.6,
    followersCount: 172,
    profileViews: 930,
  },
  {
    name: "Comets Azzure Volleyball",
    type: "club",
    sports: ["Volleyball"],
    sport: "Volleyball",
    ageGroups: ["Under 14", "Under 18"],
    city: "Seattle",
    state: "WA",
    country: "US",
    location: { type: "Point", coordinates: [-122.3321, 47.6062] },
    about:
      "Premier volleyball club with regional tournament experience and highly qualified coaching staff.",
    ratingAgg: { overallAvg: 4.5, totalReviews: 42 },
    ratingAvg: 4.5,
    followersCount: 88,
    profileViews: 440,
  },
  {
    name: "NA Warriors Tennis League",
    type: "league",
    sports: ["Tennis"],
    sport: "Tennis",
    ageGroups: ["Under 10", "Under 14"],
    city: "Phoenix",
    state: "AZ",
    country: "US",
    location: { type: "Point", coordinates: [-112.074, 33.4484] },
    about:
      "Structured tennis league with age-tiered match play, clinics, and weekend tournaments.",
    ratingAgg: { overallAvg: 4.4, totalReviews: 36 },
    ratingAvg: 4.4,
    followersCount: 72,
    profileViews: 380,
  },
  {
    name: "Elite Track & Field Program",
    type: "club",
    sports: ["Track & Field"],
    sport: "Track & Field",
    ageGroups: ["Under 14", "Under 18"],
    city: "Houston",
    state: "TX",
    country: "US",
    location: { type: "Point", coordinates: [-95.3698, 29.7604] },
    about:
      "Developing sprinters, jumpers, and distance runners through periodized training and meet experience.",
    ratingAgg: { overallAvg: 4.3, totalReviews: 28 },
    ratingAvg: 4.3,
    followersCount: 64,
    profileViews: 310,
  },
  {
    name: "Gymnastics & Cheer Academy",
    type: "club",
    sports: ["Gymnastics"],
    sport: "Gymnastics",
    ageGroups: ["Under 8", "Under 10"],
    city: "Denver",
    state: "CO",
    country: "US",
    location: { type: "Point", coordinates: [-104.9903, 39.7392] },
    about:
      "Fun, high-energy gymnastics and cheer program building strength, flexibility, and confidence.",
    ratingAgg: { overallAvg: 4.9, totalReviews: 114 },
    ratingAvg: 4.9,
    followersCount: 198,
    profileViews: 1010,
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildAuthState() {
  return {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };
}

async function ensureDemoOrganization(users) {
  const now = new Date();
  const existing = await users.findOne({ email: DEMO_ORG_EMAIL });

  if (existing) {
    if (existing.role !== "organization") {
      throw new Error(
        `Email "${DEMO_ORG_EMAIL}" already exists with role "${existing.role}".`,
      );
    }
    return { action: "existing", id: existing._id };
  }

  const passwordHash = await bcrypt.hash(
    DEMO_ORG_PASSWORD,
    await bcrypt.genSalt(PASSWORD_SALT_ROUNDS),
  );

  const result = await users.insertOne({
    email: DEMO_ORG_EMAIL,
    role: "organization",
    passwordHash,
    isActive: true,
    isEmailVerified: true,
    refreshTokenHash: null,
    emailVerification: buildAuthState(),
    passwordReset: buildAuthState(),
    firstName: null,
    lastName: null,
    displayName: DEMO_ORG_NAME,
    avatarUrl: null,
    suspendedAt: null,
    suspensionReason: null,
    organization: {
      name: DEMO_ORG_NAME,
      photoUrl: null,
      bio: "Demo organization used to seed published programs for sponsor testing.",
    },
    createdAt: now,
    updatedAt: now,
  });

  return { action: "created", id: result.insertedId };
}

async function seedPrograms(programs, ownerId) {
  const now = new Date();
  const existingNames = new Set(
    (await programs.find({ ownerId }, { projection: { name: 1 } }).toArray()).map(
      (doc) => String(doc.name || "").toLowerCase(),
    ),
  );

  const docsToInsert = PROGRAM_TEMPLATES.filter(
    (template) => !existingNames.has(template.name.toLowerCase()),
  ).map((template) => ({
    ownerId,
    name: template.name,
    type: template.type,
    programType: template.type,
    sports: template.sports,
    sport: template.sport,
    ageGroups: template.ageGroups,
    status: "published",
    addressLine: "",
    city: template.city,
    state: template.state,
    postcode: "",
    postalCode: "",
    country: template.country,
    location: template.location,
    about: template.about,
    coverKey: null,
    heroImageKey: null,
    mediaKeys: [],
    phone: "",
    email: "",
    supportEmail: "",
    facilityMedia: [],
    headCoach: null,
    media: [],
    schedule: [],
    pricing: [],
    faqs: [],
    highlights: [],
    tags: [],
    verified: true,
    ratingAgg: template.ratingAgg,
    ratingAvg: template.ratingAvg,
    ratingCount: template.ratingAgg.totalReviews,
    followersCount: template.followersCount,
    profileViews: template.profileViews,
    lastActivityAt: now,
    createdAt: now,
    updatedAt: now,
  }));

  if (!docsToInsert.length) {
    return { inserted: 0, skipped: PROGRAM_TEMPLATES.length };
  }

  const result = await programs.insertMany(docsToInsert);
  return {
    inserted: Object.keys(result.insertedIds).length,
    skipped: PROGRAM_TEMPLATES.length - docsToInsert.length,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) {
    console.error("[seed:sponsored-programs] MONGO_URI is not set.");
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(mongoUri);

    const users = mongoose.connection.collection(USERS_COLLECTION);
    const programs = mongoose.connection.collection(PROGRAMS_COLLECTION);

    const org = await ensureDemoOrganization(users);
    console.log(
      `[seed:sponsored-programs] organization ${org.action}: ${DEMO_ORG_EMAIL} (${org.id})`,
    );

    const { inserted, skipped } = await seedPrograms(programs, org.id);
    console.log(
      `[seed:sponsored-programs] programs inserted=${inserted}, skipped(existing)=${skipped}.`,
    );
    console.log(
      "[seed:sponsored-programs] Done. Refresh the sponsor-portal Sponsor Program modal to see the catalog.",
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown seed failure.";
    console.error(`[seed:sponsored-programs] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
