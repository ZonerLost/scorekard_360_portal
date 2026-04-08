/**
 * seed-programs.js
 *
 * Seeds published programs for organization (program-owner) users that
 * currently have no programs. Safe to run multiple times — idempotent per org.
 *
 * Usage: node scripts/seed-programs.js
 */

const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const PROGRAMS_COLLECTION = "programs";

// ---------------------------------------------------------------------------
// Program templates (cycled across org owners)
// ---------------------------------------------------------------------------

const PROGRAM_TEMPLATES = [
  {
    name: "Youth Soccer League",
    type: "league",
    sports: ["Soccer"],
    sport: "Soccer",
    ageGroups: ["Under 10", "Under 12"],
    addressLine: "100 City Park Rd",
    city: "Los Angeles",
    state: "CA",
    location: { type: "Point", coordinates: [-118.2437, 34.0522] },
    about: "Competitive youth soccer league focusing on skill development and teamwork.",
    ratingAgg: { overallAvg: 4.7, totalReviews: 18 },
    ratingAvg: 4.7,
    followersCount: 142,
    profileViews: 890,
    status: "published",
  },
  {
    name: "Elite Basketball Club",
    type: "club",
    sports: ["Basketball"],
    sport: "Basketball",
    ageGroups: ["Under 14", "Under 16"],
    addressLine: "250 Hoops Ave",
    city: "Chicago",
    state: "IL",
    location: { type: "Point", coordinates: [-87.6298, 41.8781] },
    about: "High-performance basketball club for serious young athletes.",
    ratingAgg: { overallAvg: 4.5, totalReviews: 12 },
    ratingAvg: 4.5,
    followersCount: 98,
    profileViews: 540,
    status: "published",
  },
  {
    name: "Summer Swimming Academy",
    type: "team",
    sports: ["Swimming"],
    sport: "Swimming",
    ageGroups: ["Under 8", "Under 10", "Under 12"],
    addressLine: "88 Aquatic Blvd",
    city: "Orlando",
    state: "FL",
    location: { type: "Point", coordinates: [-81.3792, 28.5383] },
    about: "Structured swim training with certified coaches for all levels.",
    ratingAgg: { overallAvg: 4.8, totalReviews: 24 },
    ratingAvg: 4.8,
    followersCount: 210,
    profileViews: 1120,
    status: "published",
  },
  {
    name: "Track & Field Development Program",
    type: "club",
    sports: ["Track & Field"],
    sport: "Track & Field",
    ageGroups: ["Under 14", "Under 18"],
    addressLine: "321 Sprint Lane",
    city: "Houston",
    state: "TX",
    location: { type: "Point", coordinates: [-95.3698, 29.7604] },
    about: "Developing tomorrow's track stars through structured training and competition.",
    ratingAgg: { overallAvg: 4.3, totalReviews: 9 },
    ratingAvg: 4.3,
    followersCount: 67,
    profileViews: 310,
    status: "published",
  },
  {
    name: "Junior Tennis League",
    type: "league",
    sports: ["Tennis"],
    sport: "Tennis",
    ageGroups: ["Under 10", "Under 14"],
    addressLine: "44 Racket Rd",
    city: "Phoenix",
    state: "AZ",
    location: { type: "Point", coordinates: [-112.074, 33.4484] },
    about: "Structured tennis league for junior players focused on technique and match play.",
    ratingAgg: { overallAvg: 4.6, totalReviews: 15 },
    ratingAvg: 4.6,
    followersCount: 113,
    profileViews: 650,
    status: "published",
  },
  {
    name: "Baseball Academy",
    type: "club",
    sports: ["Baseball"],
    sport: "Baseball",
    ageGroups: ["Under 12", "Under 16"],
    addressLine: "99 Diamond Dr",
    city: "Miami",
    state: "FL",
    location: { type: "Point", coordinates: [-80.1918, 25.7617] },
    about: "Comprehensive baseball training covering hitting, pitching, and fielding.",
    ratingAgg: { overallAvg: 4.4, totalReviews: 11 },
    ratingAvg: 4.4,
    followersCount: 88,
    profileViews: 420,
    status: "published",
  },
  {
    name: "Gymnastics & Cheer Program",
    type: "club",
    sports: ["Gymnastics"],
    sport: "Gymnastics",
    ageGroups: ["Under 8", "Under 10"],
    addressLine: "55 Tumble Way",
    city: "Denver",
    state: "CO",
    location: { type: "Point", coordinates: [-104.9903, 39.7392] },
    about: "Fun and energetic gymnastics program building coordination and confidence.",
    ratingAgg: { overallAvg: 4.9, totalReviews: 27 },
    ratingAvg: 4.9,
    followersCount: 187,
    profileViews: 970,
    status: "published",
  },
  {
    name: "Volleyball Club Premier",
    type: "club",
    sports: ["Volleyball"],
    sport: "Volleyball",
    ageGroups: ["Under 14", "Under 18"],
    addressLine: "17 Spike St",
    city: "Seattle",
    state: "WA",
    location: { type: "Point", coordinates: [-122.3321, 47.6062] },
    about: "Premier volleyball club competing in regional and national tournaments.",
    ratingAgg: { overallAvg: 4.5, totalReviews: 13 },
    ratingAvg: 4.5,
    followersCount: 102,
    profileViews: 560,
    status: "published",
  },
  {
    name: "Youth Flag Football League",
    type: "league",
    sports: ["Football"],
    sport: "Football",
    ageGroups: ["Under 8", "Under 10", "Under 12"],
    addressLine: "200 Gridiron Ave",
    city: "Dallas",
    state: "TX",
    location: { type: "Point", coordinates: [-96.797, 32.7767] },
    about: "Safe and exciting flag football for young athletes building game fundamentals.",
    ratingAgg: { overallAvg: 4.6, totalReviews: 20 },
    ratingAvg: 4.6,
    followersCount: 155,
    profileViews: 780,
    status: "published",
  },
  {
    name: "Martial Arts & Fitness Academy",
    type: "club",
    sports: ["Martial Arts"],
    sport: "Martial Arts",
    ageGroups: ["Under 8", "Under 12", "Under 16"],
    addressLine: "33 Dojo Blvd",
    city: "San Diego",
    state: "CA",
    location: { type: "Point", coordinates: [-117.1611, 32.7157] },
    about: "Discipline-focused martial arts program blending fitness, respect, and competition.",
    ratingAgg: { overallAvg: 4.8, totalReviews: 22 },
    ratingAvg: 4.8,
    followersCount: 178,
    profileViews: 860,
    status: "published",
  },
  {
    name: "Cross Country Running Club",
    type: "club",
    sports: ["Running"],
    sport: "Running",
    ageGroups: ["Under 12", "Under 16", "Under 18"],
    addressLine: "77 Trail Rd",
    city: "Portland",
    state: "OR",
    location: { type: "Point", coordinates: [-122.6765, 45.5231] },
    about: "Endurance-focused cross country club for runners of all ability levels.",
    ratingAgg: { overallAvg: 4.4, totalReviews: 10 },
    ratingAvg: 4.4,
    followersCount: 74,
    profileViews: 340,
    status: "published",
  },
  {
    name: "Ice Hockey Development League",
    type: "league",
    sports: ["Ice Hockey"],
    sport: "Ice Hockey",
    ageGroups: ["Under 10", "Under 14"],
    addressLine: "12 Rink Rd",
    city: "Minneapolis",
    state: "MN",
    location: { type: "Point", coordinates: [-93.265, 44.9778] },
    about: "Competitive ice hockey league developing skills on and off the ice.",
    ratingAgg: { overallAvg: 4.7, totalReviews: 16 },
    ratingAvg: 4.7,
    followersCount: 130,
    profileViews: 720,
    status: "published",
  },
];

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function seedPrograms() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) throw new Error("MONGO_URI is not set.");

  await mongoose.connect(mongoUri);

  const usersCol = mongoose.connection.collection(USERS_COLLECTION);
  const programsCol = mongoose.connection.collection(PROGRAMS_COLLECTION);

  // Find all organization users
  const orgUsers = await usersCol
    .find(
      { role: "organization", isActive: true },
      { projection: { _id: 1, displayName: 1, firstName: 1, lastName: 1 } },
    )
    .toArray();

  if (!orgUsers.length) {
    return { skipped: true, reason: "No organization users found." };
  }

  const now = new Date();
  let totalInserted = 0;
  let ownersSeeded = 0;
  const templateCount = PROGRAM_TEMPLATES.length;

  for (let i = 0; i < orgUsers.length; i++) {
    const owner = orgUsers[i];
    const ownerId = owner._id;

    // Check if this owner already has programs
    const existing = await programsCol.countDocuments({ ownerId });
    if (existing > 0) continue;

    // Assign 3-4 programs per owner (cycling through templates)
    const count = 3 + (i % 2); // alternates between 3 and 4
    const docs = [];

    for (let j = 0; j < count; j++) {
      const t = PROGRAM_TEMPLATES[(i * count + j) % templateCount];
      docs.push({
        ownerId,
        name: t.name,
        type: t.type,
        programType: t.type,
        sports: t.sports,
        sport: t.sport,
        ageGroups: t.ageGroups,
        status: t.status,
        addressLine: t.addressLine,
        city: t.city,
        state: t.state,
        postcode: "",
        postalCode: "",
        country: "US",
        location: t.location,
        about: t.about,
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
        verified: false,
        ratingAgg: t.ratingAgg,
        ratingAvg: t.ratingAvg,
        ratingCount: t.ratingAgg.totalReviews,
        followersCount: t.followersCount,
        profileViews: t.profileViews,
        lastActivityAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }

    const result = await programsCol.insertMany(docs);
    totalInserted += Object.keys(result.insertedIds).length;
    ownersSeeded++;
  }

  return {
    skipped: false,
    orgUsersFound: orgUsers.length,
    ownersSeeded,
    totalInserted,
  };
}

async function main() {
  try {
    const result = await seedPrograms();

    if (result.skipped) {
      console.log(`[seed:programs] skipped: ${result.reason}`);
      return;
    }

    if (result.ownersSeeded === 0) {
      console.log(
        `[seed:programs] skipped: all ${result.orgUsersFound} org user(s) already have programs.`,
      );
      return;
    }

    console.log(
      `[seed:programs] inserted ${result.totalInserted} programs for ${result.ownersSeeded} owner(s) ` +
        `(${result.orgUsersFound} org users found).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error(`[seed:programs] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
