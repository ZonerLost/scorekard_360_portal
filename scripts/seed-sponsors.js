const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config();

const DEFAULT_ADMIN_EMAIL = "scoredkard@admin.com";
const SPONSORS_COLLECTION = "sponsors";
const PROGRAMS_COLLECTION = "programs";
const USERS_COLLECTION = "users";

const SPONSOR_TEMPLATES = [
  {
    campaignName: "Nike Performance Partner",
    subtitle: "Seasonal gear support for youth training programs.",
    contact: {
      name: "Sarah Mitchell",
      email: "partnerships@nike.example",
      phone: "+1-555-210-1001",
    },
    status: "active",
    clicks: 148,
  },
  {
    campaignName: "Gatorade Recovery Series",
    subtitle: "Hydration and recovery packages for tournament weekends.",
    contact: {
      name: "James Carter",
      email: "teams@gatorade.example",
      phone: "+1-555-210-1002",
    },
    status: "pending",
    clicks: 64,
  },
  {
    campaignName: "Under Armour Team Kit",
    subtitle: "Uniform and training kit sponsor for competitive squads.",
    contact: {
      name: "Emily Ross",
      email: "community@underarmour.example",
      phone: "+1-555-210-1003",
    },
    status: "inactive",
    clicks: 21,
  },
];

function normalizeText(value) {
  return String(value || "").trim();
}

function slugify(value) {
  return normalizeText(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildProgramCategory(program) {
  const singleSport = normalizeText(program?.sport);
  if (singleSport) {
    return singleSport;
  }

  const sports = Array.isArray(program?.sports) ? program.sports : [];
  const firstSport = sports.map(normalizeText).find(Boolean);
  return firstSport || "General Sports";
}

function buildProgramRegion(program) {
  const primaryLocation = [program?.city, program?.state]
    .map(normalizeText)
    .filter(Boolean)
    .join(", ");

  if (primaryLocation) {
    return primaryLocation;
  }

  return normalizeText(program?.country) || "United States";
}

function buildCampaignLink(template, program) {
  const slug = slugify(`${template.campaignName} ${program?.name || ""}`) || "sponsor";
  return `https://www.scorekard.com/partners/${slug}`;
}

function buildSponsorDoc({ template, program, adminId, now }) {
  const isReviewed = template.status !== "pending";

  return {
    campaignName: template.campaignName,
    subtitle: template.subtitle,
    campaignLink: buildCampaignLink(template, program),
    programId: program._id,
    programName: normalizeText(program.name),
    contact: {
      name: template.contact.name,
      email: template.contact.email,
      phone: template.contact.phone,
    },
    category: buildProgramCategory(program),
    region: buildProgramRegion(program),
    logoKey: null,
    bannerKey: null,
    status: template.status,
    clicks: template.clicks,
    reviewNotes: "",
    reviewedBy: isReviewed ? adminId : null,
    reviewedAt: isReviewed ? now : null,
    createdBy: adminId,
    updatedBy: adminId,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

async function seedSponsors() {
  const mongoUri = normalizeText(process.env.MONGO_URI);
  if (!mongoUri) {
    throw new Error("MONGO_URI is not set.");
  }

  await mongoose.connect(mongoUri);

  const sponsors = mongoose.connection.collection(SPONSORS_COLLECTION);
  const programs = mongoose.connection.collection(PROGRAMS_COLLECTION);
  const users = mongoose.connection.collection(USERS_COLLECTION);

  const existingSponsorsCount = await sponsors.countDocuments({ deletedAt: null });
  if (existingSponsorsCount > 0) {
    return {
      skipped: true,
      reason: `Sponsors already exist (${existingSponsorsCount}).`,
      insertedCount: 0,
    };
  }

  const availablePrograms = await programs
    .find({ status: "published" }, { projection: { _id: 1, name: 1, sport: 1, sports: 1, city: 1, state: 1, country: 1 } })
    .limit(SPONSOR_TEMPLATES.length)
    .toArray();

  const fallbackPrograms =
    availablePrograms.length > 0
      ? availablePrograms
      : await programs
          .find({}, { projection: { _id: 1, name: 1, sport: 1, sports: 1, city: 1, state: 1, country: 1 } })
          .limit(SPONSOR_TEMPLATES.length)
          .toArray();

  if (!fallbackPrograms.length) {
    return {
      skipped: true,
      reason: "No programs available to attach sponsor campaigns.",
      insertedCount: 0,
    };
  }

  const defaultAdminEmail = normalizeText(
    process.env.SPONSOR_SEED_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL,
  ).toLowerCase();

  const adminUser =
    (await users.findOne(
      { email: defaultAdminEmail, role: "admin" },
      { projection: { _id: 1 } },
    )) ||
    (await users.findOne({ role: "admin" }, { projection: { _id: 1 } }));

  const adminId = adminUser?._id ?? null;
  const now = new Date();

  const payload = fallbackPrograms.map((program, index) =>
    buildSponsorDoc({
      template: SPONSOR_TEMPLATES[index % SPONSOR_TEMPLATES.length],
      program,
      adminId,
      now,
    }),
  );

  const result = await sponsors.insertMany(payload);

  return {
    skipped: false,
    insertedCount: Object.keys(result.insertedIds).length,
    seededPrograms: payload.map((item) => item.programName),
  };
}

async function main() {
  try {
    const result = await seedSponsors();

    if (result.skipped) {
      console.log(`[seed:sponsors] skipped: ${result.reason}`);
      return;
    }

    console.log(
      `[seed:sponsors] inserted ${result.insertedCount} sponsors for programs: ${result.seededPrograms.join(", ")}`,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown sponsor seed failure.";
    console.error(`[seed:sponsors] ${message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

void main();
