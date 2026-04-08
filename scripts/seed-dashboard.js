/**
 * seed-dashboard.js
 *
 * Seeds data to make the admin dashboard display meaningful statistics:
 *   - 20 active parent + athlete users (boosts "Total Active Users")
 *   - Up to 24 reviews spread across months of the current year (fills the
 *     "Review Trends" chart and produces Top/Most Active Programs data)
 *
 * Reviews are only seeded if published programs exist.
 * Idempotent — skips each section if seed data already exists.
 *
 * Usage: node scripts/seed-dashboard.js
 */

const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const REVIEWS_COLLECTION = "reviews";
const PROGRAMS_COLLECTION = "programs";
const SEED_EMAIL_PREFIX = "seed-dashboard-";
const SEED_EMAIL_DOMAIN = "@scorekard.dev";

// ---------------------------------------------------------------------------
// User templates (10 parents + 10 athletes)
// ---------------------------------------------------------------------------

const USER_TEMPLATES = [
  // Parents
  { slug: "parent-01", firstName: "Amanda", lastName: "Foster", role: "parent" },
  { slug: "parent-02", firstName: "Derek", lastName: "Hughes", role: "parent" },
  { slug: "parent-03", firstName: "Priya", lastName: "Sharma", role: "parent" },
  { slug: "parent-04", firstName: "Kevin", lastName: "Nguyen", role: "parent" },
  { slug: "parent-05", firstName: "Rachel", lastName: "Coleman", role: "parent" },
  { slug: "parent-06", firstName: "Brian", lastName: "Patterson", role: "parent" },
  { slug: "parent-07", firstName: "Monica", lastName: "Rivera", role: "parent" },
  { slug: "parent-08", firstName: "Jason", lastName: "Bell", role: "parent" },
  { slug: "parent-09", firstName: "Tanya", lastName: "Mitchell", role: "parent" },
  { slug: "parent-10", firstName: "Chris", lastName: "Edwards", role: "parent" },
  // Athletes
  { slug: "athlete-01", firstName: "Jordan", lastName: "Hayes", role: "athlete" },
  { slug: "athlete-02", firstName: "Mia", lastName: "Gonzalez", role: "athlete" },
  { slug: "athlete-03", firstName: "Tyler", lastName: "Brooks", role: "athlete" },
  { slug: "athlete-04", firstName: "Zoe", lastName: "Patel", role: "athlete" },
  { slug: "athlete-05", firstName: "Caleb", lastName: "Stewart", role: "athlete" },
  { slug: "athlete-06", firstName: "Alexis", lastName: "Ward", role: "athlete" },
  { slug: "athlete-07", firstName: "Ethan", lastName: "Long", role: "athlete" },
  { slug: "athlete-08", firstName: "Hailey", lastName: "Reed", role: "athlete" },
  { slug: "athlete-09", firstName: "Mason", lastName: "Cook", role: "athlete" },
  { slug: "athlete-10", firstName: "Chloe", lastName: "Morgan", role: "athlete" },
];

// Review texts to seed across programs
const REVIEW_TEXTS = [
  "Outstanding coaching staff and a great environment for young athletes to grow.",
  "My child improved significantly in just a few months. Highly recommend this program.",
  "Very well organised with excellent communication from the coaches throughout the season.",
  "The facility is top-notch and the curriculum is well thought out for different skill levels.",
  "Fantastic program that balances skill development with fun. My daughter loves it.",
  "Coaches are patient, knowledgeable, and genuinely care about each athlete's progress.",
  "Great atmosphere and a very professional setup. Worth every penny.",
  "My son gained so much confidence after joining. The team culture here is excellent.",
  "The attention to individual development is impressive. Each athlete gets personalised feedback.",
  "Really good program. The drills are challenging but appropriate for the age group.",
  "Excellent value and a supportive community. We'll definitely be back next season.",
  "The seasonal schedule worked perfectly for our family. Very flexible and accommodating.",
  "Best sports program we've tried. The head coach has a real talent for motivating kids.",
  "Wonderful experience from start to finish. Registration was smooth and staff were helpful.",
  "My child's technique has improved noticeably. The structured approach really works.",
  "Great balance of competitive and recreational focus. Suitable for all ability levels.",
  "The coaches make every practice feel purposeful. My athlete always comes home energised.",
  "Very impressed by the safety protocols and how professionally everything is run.",
  "A high-quality program with dedicated coaches who clearly love what they do.",
  "The program exceeded our expectations. Thorough, structured, and lots of fun.",
  "My son has made great friends here on top of improving his skills. Community feel.",
  "Excellent communication, structured sessions, and visible results. Five stars.",
  "Top tier experience. The drills are creative and the coaches explain the 'why' behind them.",
  "Consistently excellent. This is the gold standard for youth athletic development.",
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

function buildSeedUser(template, now) {
  const profileKey = template.role === "parent" ? "parent" : "athlete";
  const profileData =
    template.role === "parent"
      ? {
          fullName: `${template.firstName} ${template.lastName}`,
          gender: null,
          cityLocation: "",
          photoUrl: null,
          bio: null,
          interests: [],
          sportInterests: [],
          onboarding: { step: 4, completed: true },
          verification: {
            status: "pending",
            documentUrl: null,
            submittedAt: null,
            reviewedAt: null,
            notes: null,
          },
          linkedAthletes: [],
          athleteRequests: [],
        }
      : {
          fullName: `${template.firstName} ${template.lastName}`,
          gender: null,
          cityLocation: "",
          photoUrl: null,
          bio: null,
          dob: null,
          sport: null,
          position: null,
          achievementsText: null,
          privacy: {
            location: "private",
            positions: "private",
            achievements: "private",
            badges: "private",
            following: "public",
            reviews: "public",
          },
          onboarding: { step: 5, completed: true },
          verification: {
            status: "pending",
            documentUrl: null,
            submittedAt: null,
            reviewedAt: null,
            notes: null,
          },
          linkedParent: null,
          parentRequests: [],
          invited: {
            isInvited: false,
            invitedByParentId: null,
            inviteTokenHash: null,
            inviteExpiresAt: null,
            invitedAt: null,
          },
        };

  return {
    email: `${SEED_EMAIL_PREFIX}${template.slug}${SEED_EMAIL_DOMAIN}`,
    role: template.role,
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
    [profileKey]: profileData,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Returns a Date set to a random day within the given month of the current year.
 */
function randomDateInMonth(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.floor(Math.random() * daysInMonth) + 1;
  return new Date(year, monthIndex, day, Math.floor(Math.random() * 18) + 6);
}

/**
 * Distributes review indices across months (Jan–current month).
 * Returns an array of { reviewIndex, date } objects.
 */
function distributeReviewsAcrossYear(totalReviews) {
  const year = new Date().getFullYear();
  const currentMonth = new Date().getMonth(); // 0-based
  const availableMonths = currentMonth + 1; // Jan through current month

  const assignments = [];
  for (let i = 0; i < totalReviews; i++) {
    const monthIndex = i % availableMonths;
    assignments.push({ reviewIndex: i, date: randomDateInMonth(year, monthIndex) });
  }

  // Sort chronologically so inserts are ordered
  assignments.sort((a, b) => a.date - b.date);
  return assignments;
}

// ---------------------------------------------------------------------------
// Seed functions
// ---------------------------------------------------------------------------

async function seedDashboardUsers(usersCol) {
  const existingCount = await usersCol.countDocuments({
    email: { $regex: `^${SEED_EMAIL_PREFIX}`, $options: "i" },
  });

  if (existingCount > 0) {
    return {
      skipped: true,
      reason: `Seed dashboard users already exist (${existingCount}).`,
      insertedCount: 0,
    };
  }

  const now = new Date();
  const docs = USER_TEMPLATES.map((t) => buildSeedUser(t, now));
  const result = await usersCol.insertMany(docs);

  return {
    skipped: false,
    insertedCount: Object.keys(result.insertedIds).length,
    parents: USER_TEMPLATES.filter((t) => t.role === "parent").length,
    athletes: USER_TEMPLATES.filter((t) => t.role === "athlete").length,
  };
}

async function seedDashboardReviews(reviewsCol, programsCol, usersCol) {
  // Fetch published programs
  const programs = await programsCol
    .find({ status: "published" }, { projection: { _id: 1, name: 1 } })
    .limit(12)
    .toArray();

  if (!programs.length) {
    return {
      skipped: true,
      reason: "No published programs found. Reviews require at least one published program.",
      insertedCount: 0,
    };
  }

  // Fetch seed dashboard users as authors
  const authors = await usersCol
    .find(
      {
        email: { $regex: `^${SEED_EMAIL_PREFIX}`, $options: "i" },
        role: { $in: ["parent", "athlete"] },
      },
      { projection: { _id: 1, role: 1 } },
    )
    .toArray();

  if (!authors.length) {
    return {
      skipped: true,
      reason: "Seed dashboard users not found. Run seed-dashboard.js users section first.",
      insertedCount: 0,
    };
  }

  // How many reviews can we create? One review per (author, program) pair
  const pairsAvailable = Math.min(programs.length * authors.length, REVIEW_TEXTS.length);
  if (pairsAvailable === 0) {
    return { skipped: true, reason: "No valid author-program pairs available.", insertedCount: 0 };
  }

  // Check if any seed reviews already exist
  const existingCount = await reviewsCol.countDocuments({
    authorUserId: { $in: authors.map((a) => a._id) },
    deletedAt: null,
  });

  if (existingCount > 0) {
    return {
      skipped: true,
      reason: `Seed dashboard reviews already exist (${existingCount}).`,
      insertedCount: 0,
    };
  }

  // Build (author, program) pairs without duplicates
  const pairs = [];
  outer: for (let pi = 0; pi < programs.length; pi++) {
    for (let ai = 0; ai < authors.length; ai++) {
      if (pairs.length >= REVIEW_TEXTS.length) break outer;
      pairs.push({ program: programs[pi], author: authors[ai] });
    }
  }

  const assignments = distributeReviewsAcrossYear(pairs.length);
  const ratings = [4, 5, 4, 5, 3, 5, 4, 5, 4, 4, 5, 5, 3, 4, 5, 4, 5, 5, 4, 5, 4, 5, 5, 4];

  const docs = assignments.map(({ reviewIndex, date }) => {
    const { program, author } = pairs[reviewIndex];
    const rating = ratings[reviewIndex % ratings.length];
    return {
      targetType: "program",
      targetId: program._id,
      programId: program._id,
      authorUserId: author._id,
      authorRole: author.role === "athlete" ? "athlete" : "parent",
      athleteId: null,
      ratings: { overall: rating },
      overallRating: rating,
      overall: rating,
      text: REVIEW_TEXTS[reviewIndex],
      media: [],
      anonymous: false,
      commentsEnabled: true,
      coachResponse: null,
      moderation: {
        state: "approved",
        reason: "",
        reviewedBy: null,
        reviewedAt: null,
      },
      deletedAt: null,
      createdAt: date,
      updatedAt: date,
    };
  });

  const result = await reviewsCol.insertMany(docs);
  return {
    skipped: false,
    insertedCount: Object.keys(result.insertedIds).length,
    programs: programs.length,
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function seedDashboard() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) throw new Error("MONGO_URI is not set.");

  await mongoose.connect(mongoUri);

  const usersCol = mongoose.connection.collection(USERS_COLLECTION);
  const reviewsCol = mongoose.connection.collection(REVIEWS_COLLECTION);
  const programsCol = mongoose.connection.collection(PROGRAMS_COLLECTION);

  const userResult = await seedDashboardUsers(usersCol);
  const reviewResult = await seedDashboardReviews(reviewsCol, programsCol, usersCol);

  return { userResult, reviewResult };
}

async function main() {
  try {
    const { userResult, reviewResult } = await seedDashboard();

    // Users
    if (userResult.skipped) {
      console.log(`[seed:dashboard] users — skipped: ${userResult.reason}`);
    } else {
      console.log(
        `[seed:dashboard] users — inserted ${userResult.insertedCount} ` +
          `(${userResult.parents} parents, ${userResult.athletes} athletes)`,
      );
    }

    // Reviews
    if (reviewResult.skipped) {
      console.log(`[seed:dashboard] reviews — skipped: ${reviewResult.reason}`);
    } else {
      console.log(
        `[seed:dashboard] reviews — inserted ${reviewResult.insertedCount} approved reviews ` +
          `spread across ${new Date().getFullYear()} for ${reviewResult.programs} program(s)`,
      );
      console.log("[seed:dashboard] review trend chart and top-rated programs will now show real data");
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown failure.";
    console.error(`[seed:dashboard] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
