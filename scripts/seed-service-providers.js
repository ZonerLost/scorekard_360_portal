/**
 * seed-service-providers.js
 *
 * Seeds 6 vendor (service provider) users and their matching provider profiles.
 * Idempotent — skips if seed vendor users already exist.
 *
 * Usage: node scripts/seed-service-providers.js
 */

const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const PROVIDERS_COLLECTION = "providers";
const SEED_EMAIL_PREFIX = "seed-vendor-";
const SEED_EMAIL_DOMAIN = "@scorekard.dev";

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

const VENDOR_TEMPLATES = [
  {
    slug: "gym",
    firstName: "Marcus",
    lastName: "Reynolds",
    provider: {
      displayName: "Peak Performance Gym",
      category: "Fitness Center",
      bio: "State-of-the-art training facility with certified coaches for athletes of all levels.",
      phone: "+1-555-301-1001",
      email: "info@peakgym.example",
      website: "https://peakgym.example",
      addressLine: "123 Athletic Blvd",
      city: "Los Angeles",
      state: "CA",
      sports: ["Basketball", "Soccer", "Track & Field"],
      hoursText: "Mon–Fri 6am–10pm, Sat–Sun 8am–8pm",
      status: "published",
      location: { type: "Point", coordinates: [-118.2437, 34.0522] },
    },
  },
  {
    slug: "camp",
    firstName: "Sarah",
    lastName: "Thompson",
    provider: {
      displayName: "Elite Sports Camp",
      category: "Sports Camp",
      bio: "Immersive summer camps and weekend programs for youth athletes aged 8–18.",
      phone: "+1-555-301-1002",
      email: "register@elitecamp.example",
      website: "https://elitecamp.example",
      addressLine: "456 Champions Way",
      city: "Orlando",
      state: "FL",
      sports: ["Swimming", "Tennis", "Soccer"],
      hoursText: "Mon–Sun 7am–6pm during camp season",
      status: "published",
      location: { type: "Point", coordinates: [-81.3792, 28.5383] },
    },
  },
  {
    slug: "clinic",
    firstName: "David",
    lastName: "Park",
    provider: {
      displayName: "Athletes Clinic & Recovery",
      category: "Sports Medicine",
      bio: "Comprehensive sports medicine, physiotherapy, and injury recovery services.",
      phone: "+1-555-301-1003",
      email: "appointments@athletesclinic.example",
      website: "",
      addressLine: "789 Wellness Ave",
      city: "Chicago",
      state: "IL",
      sports: ["All Sports"],
      hoursText: "Mon–Fri 9am–7pm, Sat 10am–4pm",
      status: "draft",
      location: { type: "Point", coordinates: [-87.6298, 41.8781] },
    },
  },
  {
    slug: "academy",
    firstName: "Jennifer",
    lastName: "Walsh",
    provider: {
      displayName: "Champions Academy",
      category: "Training Academy",
      bio: "Year-round skill development and elite coaching for competitive young athletes.",
      phone: "+1-555-301-1004",
      email: "enroll@championsacademy.example",
      website: "https://championsacademy.example",
      addressLine: "321 Varsity Dr",
      city: "Houston",
      state: "TX",
      sports: ["Football", "Basketball", "Baseball"],
      hoursText: "Mon–Sat 8am–9pm",
      status: "published",
      location: { type: "Point", coordinates: [-95.3698, 29.7604] },
    },
  },
  {
    slug: "training",
    firstName: "Carlos",
    lastName: "Mendez",
    provider: {
      displayName: "ProTraining Studio",
      category: "Personal Training",
      bio: "One-on-one and small group training sessions tailored to each athlete's goals.",
      phone: "+1-555-301-1005",
      email: "book@protraining.example",
      website: "",
      addressLine: "654 Velocity Rd",
      city: "Miami",
      state: "FL",
      sports: ["Soccer", "Swimming", "Running"],
      hoursText: "Mon–Sun 5am–9pm",
      status: "published",
      location: { type: "Point", coordinates: [-80.1918, 25.7617] },
    },
  },
  {
    slug: "center",
    firstName: "Lisa",
    lastName: "Chen",
    provider: {
      displayName: "Athlete Development Center",
      category: "Performance Center",
      bio: "Science-backed performance testing, strength & conditioning, and sports nutrition consulting.",
      phone: "+1-555-301-1006",
      email: "info@adcenter.example",
      website: "https://adcenter.example",
      addressLine: "987 Performance Pkwy",
      city: "Phoenix",
      state: "AZ",
      sports: ["Track & Field", "Basketball", "Tennis"],
      hoursText: "Mon–Fri 7am–8pm, Sat 8am–5pm",
      status: "published",
      location: { type: "Point", coordinates: [-112.074, 33.4484] },
    },
  },
];

// ---------------------------------------------------------------------------
// Builders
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

function buildVendorUser(template, now) {
  return {
    email: `${SEED_EMAIL_PREFIX}${template.slug}${SEED_EMAIL_DOMAIN}`,
    role: "vendor",
    isActive: true,
    isEmailVerified: true,
    passwordHash: null,
    refreshTokenHash: null,
    emailVerification: buildAuthState(),
    passwordReset: buildAuthState(),
    firstName: template.firstName,
    lastName: template.lastName,
    displayName: `${template.firstName} ${template.lastName}`,
    avatarUrl: null,
    suspendedAt: null,
    suspensionReason: null,
    createdAt: now,
    updatedAt: now,
  };
}

function buildProviderDoc(template, ownerId, now) {
  const p = template.provider;
  return {
    ownerId,
    status: p.status,
    displayName: p.displayName,
    category: p.category,
    categories: [p.category],
    bio: p.bio,
    description: p.bio,
    title: p.displayName,
    avatarKey: null,
    verified: false,
    addressLine: p.addressLine,
    city: p.city,
    state: p.state,
    postcode: "",
    postalCode: "",
    country: "US",
    location: p.location,
    sports: p.sports,
    ageGroups: [],
    gallery: [],
    phone: p.phone,
    email: p.email,
    website: p.website,
    hoursText: p.hoursText,
    ratingAvg: 0,
    ratingCount: 0,
    lastActivityAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------

async function seedServiceProviders() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) throw new Error("MONGO_URI is not set.");

  await mongoose.connect(mongoUri);

  const usersCol = mongoose.connection.collection(USERS_COLLECTION);
  const providersCol = mongoose.connection.collection(PROVIDERS_COLLECTION);

  const existingCount = await usersCol.countDocuments({
    email: { $regex: `^${SEED_EMAIL_PREFIX}`, $options: "i" },
  });

  if (existingCount > 0) {
    return {
      skipped: true,
      reason: `Seed vendor users already exist (${existingCount}).`,
    };
  }

  const now = new Date();

  const userDocs = VENDOR_TEMPLATES.map((t) => buildVendorUser(t, now));
  const userResult = await usersCol.insertMany(userDocs);
  const insertedUserIds = Object.values(userResult.insertedIds);

  const providerDocs = VENDOR_TEMPLATES.map((t, i) =>
    buildProviderDoc(t, insertedUserIds[i], now),
  );
  const providerResult = await providersCol.insertMany(providerDocs);

  const published = VENDOR_TEMPLATES.filter((t) => t.provider.status === "published").length;
  const draft = VENDOR_TEMPLATES.length - published;

  return {
    skipped: false,
    insertedUsers: insertedUserIds.length,
    insertedProviders: Object.keys(providerResult.insertedIds).length,
    published,
    draft,
    names: VENDOR_TEMPLATES.map((t) => t.provider.displayName),
  };
}

async function main() {
  try {
    const result = await seedServiceProviders();

    if (result.skipped) {
      console.log(`[seed:service-providers] skipped: ${result.reason}`);
      return;
    }

    console.log(
      `[seed:service-providers] inserted ${result.insertedUsers} vendor users and ` +
        `${result.insertedProviders} providers (${result.published} published, ${result.draft} draft)`,
    );
    console.log(`[seed:service-providers] providers: ${result.names.join(", ")}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error(`[seed:service-providers] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
