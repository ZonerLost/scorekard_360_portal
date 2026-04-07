const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const USERS_COLLECTION = "users";
const SEED_EMAIL_PREFIX = "seed-docverify-";
const SEED_EMAIL_DOMAIN = "@scorekard.dev";
const DUMMY_PDF_URL =
  "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";

function buildAuthState() {
  return {
    codeHash: null,
    expiresAt: null,
    attempts: 0,
    lastSentAt: null,
    resendCount: 0,
  };
}

function baseUser({ slug, firstName, lastName, role, now }) {
  return {
    email: `${SEED_EMAIL_PREFIX}${slug}${SEED_EMAIL_DOMAIN}`,
    role,
    isActive: true,
    isEmailVerified: true,
    passwordHash: null,
    refreshTokenHash: null,
    emailVerification: buildAuthState(),
    passwordReset: buildAuthState(),
    firstName,
    lastName,
    displayName: `${firstName} ${lastName}`,
    avatarUrl: null,
    suspendedAt: null,
    suspensionReason: null,
    createdAt: now,
    updatedAt: now,
  };
}

function verificationBlock(status, now) {
  const isReviewed = status === "approved" || status === "rejected";
  return {
    status,
    documentUrl: DUMMY_PDF_URL,
    submittedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
    reviewedAt: isReviewed ? new Date(now.getTime() - 12 * 60 * 60 * 1000) : null,
    notes: isReviewed
      ? status === "approved"
        ? "Identity verified successfully."
        : "Document image is unclear. Please resubmit."
      : null,
  };
}

function buildSeedUsers(now) {
  return [
    // ── Users tab: Parents ─────────────────────────────────────────
    {
      ...baseUser({ slug: "parent-pending", firstName: "James", lastName: "Wilson", role: "parent", now }),
      parent: {
        fullName: "James Wilson",
        gender: "Male",
        cityLocation: "New York, NY",
        photoUrl: null,
        bio: "Father of two athletes.",
        interests: [],
        sportInterests: ["soccer", "basketball"],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("pending", now),
        linkedAthletes: [],
        athleteRequests: [],
      },
    },
    {
      ...baseUser({ slug: "parent-approved", firstName: "Sophia", lastName: "Martinez", role: "parent", now }),
      parent: {
        fullName: "Sophia Martinez",
        gender: "Female",
        cityLocation: "Los Angeles, CA",
        photoUrl: null,
        bio: "Youth sports advocate.",
        interests: [],
        sportInterests: ["tennis", "swimming"],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("approved", now),
        linkedAthletes: [],
        athleteRequests: [],
      },
    },
    {
      ...baseUser({ slug: "parent-rejected", firstName: "Michael", lastName: "Brown", role: "parent", now }),
      parent: {
        fullName: "Michael Brown",
        gender: "Male",
        cityLocation: "Chicago, IL",
        photoUrl: null,
        bio: null,
        interests: [],
        sportInterests: ["football"],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("rejected", now),
        linkedAthletes: [],
        athleteRequests: [],
      },
    },

    // ── Users tab: Athletes ────────────────────────────────────────
    {
      ...baseUser({ slug: "athlete-pending", firstName: "Liam", lastName: "Johnson", role: "athlete", now }),
      athlete: {
        fullName: "Liam Johnson",
        gender: "Male",
        cityLocation: "Houston, TX",
        photoUrl: null,
        bio: "Competitive soccer player.",
        dob: new Date("2008-03-15"),
        sport: "Soccer",
        position: "Midfielder",
        achievementsText: "State champion 2023",
        privacy: {
          location: "private",
          positions: "private",
          achievements: "private",
          badges: "private",
          following: "public",
          reviews: "public",
        },
        onboarding: { step: 5, completed: true },
        verification: verificationBlock("pending", now),
        linkedParent: null,
        parentRequests: [],
        invited: {
          isInvited: false,
          invitedByParentId: null,
          inviteTokenHash: null,
          inviteExpiresAt: null,
          invitedAt: null,
        },
      },
    },
    {
      ...baseUser({ slug: "athlete-approved", firstName: "Emma", lastName: "Davis", role: "athlete", now }),
      athlete: {
        fullName: "Emma Davis",
        gender: "Female",
        cityLocation: "Phoenix, AZ",
        photoUrl: null,
        bio: "Swimmer and track athlete.",
        dob: new Date("2007-07-22"),
        sport: "Swimming",
        position: null,
        achievementsText: "Regional finalist 2024",
        privacy: {
          location: "private",
          positions: "private",
          achievements: "private",
          badges: "private",
          following: "public",
          reviews: "public",
        },
        onboarding: { step: 5, completed: true },
        verification: verificationBlock("approved", now),
        linkedParent: null,
        parentRequests: [],
        invited: {
          isInvited: false,
          invitedByParentId: null,
          inviteTokenHash: null,
          inviteExpiresAt: null,
          invitedAt: null,
        },
      },
    },
    {
      ...baseUser({ slug: "athlete-rejected", firstName: "Noah", lastName: "Garcia", role: "athlete", now }),
      athlete: {
        fullName: "Noah Garcia",
        gender: "Male",
        cityLocation: "San Antonio, TX",
        photoUrl: null,
        bio: null,
        dob: new Date("2009-11-05"),
        sport: "Basketball",
        position: "Point Guard",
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
        verification: verificationBlock("rejected", now),
        linkedParent: null,
        parentRequests: [],
        invited: {
          isInvited: false,
          invitedByParentId: null,
          inviteTokenHash: null,
          inviteExpiresAt: null,
          invitedAt: null,
        },
      },
    },

    // ── Coach tab ──────────────────────────────────────────────────
    {
      ...baseUser({ slug: "coach-pending", firstName: "Olivia", lastName: "Thompson", role: "coach", now }),
      coach: {
        fullName: "Olivia Thompson",
        gender: "Female",
        cityLocation: "Philadelphia, PA",
        photoUrl: null,
        bio: "10 years coaching youth basketball.",
        sports: ["Basketball"],
        specializations: ["Defense", "Youth Development"],
        experienceYears: 10,
        certifications: ["NFHS Certified", "First Aid"],
        currentTeams: ["Eagles Youth Academy"],
        achievements: ["District Coach of the Year 2022"],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("pending", now),
      },
    },
    {
      ...baseUser({ slug: "coach-approved", firstName: "William", lastName: "Anderson", role: "coach", now }),
      coach: {
        fullName: "William Anderson",
        gender: "Male",
        cityLocation: "San Diego, CA",
        photoUrl: null,
        bio: "Former professional soccer player turned coach.",
        sports: ["Soccer"],
        specializations: ["Offense", "Set Pieces"],
        experienceYears: 7,
        certifications: ["UEFA C License"],
        currentTeams: ["Pacific Youth FC"],
        achievements: [],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("approved", now),
      },
    },
    {
      ...baseUser({ slug: "coach-rejected", firstName: "Ava", lastName: "Jackson", role: "coach", now }),
      coach: {
        fullName: "Ava Jackson",
        gender: "Female",
        cityLocation: "Dallas, TX",
        photoUrl: null,
        bio: "Swimming coach with 5 years experience.",
        sports: ["Swimming"],
        specializations: ["Freestyle", "Butterfly"],
        experienceYears: 5,
        certifications: ["USA Swimming Level 1"],
        currentTeams: [],
        achievements: [],
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("rejected", now),
      },
    },

    // ── Program Owner tab: Organizations ───────────────────────────
    {
      ...baseUser({ slug: "org-pending", firstName: "Ethan", lastName: "White", role: "organization", now }),
      organization: {
        name: "Champions Youth Sports Club",
        cityLocation: "Austin, TX",
        photoUrl: null,
        bio: "Building champions on and off the field since 2010.",
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("pending", now),
      },
    },
    {
      ...baseUser({ slug: "org-approved", firstName: "Isabella", lastName: "Harris", role: "organization", now }),
      organization: {
        name: "Elite Athletic Academy",
        cityLocation: "Seattle, WA",
        photoUrl: null,
        bio: "Premier training facility for competitive youth athletes.",
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("approved", now),
      },
    },
    {
      ...baseUser({ slug: "org-rejected", firstName: "Benjamin", lastName: "Clark", role: "organization", now }),
      organization: {
        name: "Metro Sports Alliance",
        cityLocation: "Denver, CO",
        photoUrl: null,
        bio: null,
        onboarding: { step: 4, completed: true },
        verification: verificationBlock("rejected", now),
      },
    },
  ];
}

async function seedDocumentsVerify() {
  const mongoUri = String(process.env.MONGO_URI || "").trim();
  if (!mongoUri) {
    throw new Error("MONGO_URI is not set.");
  }

  await mongoose.connect(mongoUri);

  const users = mongoose.connection.collection(USERS_COLLECTION);

  const existingCount = await users.countDocuments({
    email: { $regex: `^${SEED_EMAIL_PREFIX}`, $options: "i" },
  });

  if (existingCount > 0) {
    return {
      skipped: true,
      reason: `Seed document-verify users already exist (${existingCount}).`,
      insertedCount: 0,
    };
  }

  const now = new Date();
  const payload = buildSeedUsers(now);

  const result = await users.insertMany(payload);

  return {
    skipped: false,
    insertedCount: Object.keys(result.insertedIds).length,
    summary: {
      parents: 3,
      athletes: 3,
      coaches: 3,
      organizations: 3,
    },
  };
}

async function main() {
  try {
    const result = await seedDocumentsVerify();

    if (result.skipped) {
      console.log(`[seed:documents-verify] skipped: ${result.reason}`);
      return;
    }

    const { parents, athletes, coaches, organizations } = result.summary;
    console.log(
      `[seed:documents-verify] inserted ${result.insertedCount} users — ` +
        `${parents} parents, ${athletes} athletes, ${coaches} coaches, ${organizations} organizations`,
    );
    console.log(
      `[seed:documents-verify] all users have a verification document URL set (pending / approved / rejected)`,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown seed failure.";
    console.error(`[seed:documents-verify] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
