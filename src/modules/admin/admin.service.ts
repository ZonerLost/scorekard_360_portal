import mongoose from "mongoose";
import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { ROLES } from "../../shared/constants/roles";
import type { Role } from "../../shared/constants/roles";
import { hashPassword } from "../../shared/utils/crypto";
import { isS3Key, resolveMediaUrl } from "../../shared/utils/media";
import {
  AdminUserModel,
  AthleteUserModel,
  CoachUserModel,
  OrganizationUserModel,
  ParentUserModel,
  UserModel,
} from "../users/user.model";
import * as reviewsService from "../reviews/reviews.service";
import { createNotification } from "../notifications/notifications.service";
import Program from "../programs/program.model";
import Watchlist from "../watchlist/watchlist.model";
import type {
  AdminCoachesQuery,
  AdminDocumentsVerifyQuery,
  AdminProgramOwnersQuery,
  AdminProgramReviewsQuery,
  AdminUserDocumentStatus,
  AdminUsersQuery,
  ModerationQueueQuery,
  UpdateAdminDocumentVerificationDTO,
} from "./admin.types";

const roleSet = new Set<string>(ROLES);
const documentVerifyRoleSet = new Set([
  "parent",
  "athlete",
  "coach",
  "organization",
]);

function isRole(value: unknown): value is Role {
  return typeof value === "string" && roleSet.has(value);
}

function isDocumentVerifyRole(
  value: unknown,
): value is "parent" | "athlete" | "coach" | "organization" {
  return typeof value === "string" && documentVerifyRoleSet.has(value);
}

function normalizeText(value: unknown) {
  return String(value || "").trim();
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toTitleCase(value: unknown) {
  return normalizeText(value)
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function buildDisplayName(user: any) {
  const fromShared = [
    normalizeText(user.firstName),
    normalizeText(user.lastName),
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return (
    fromShared ||
    normalizeText(user.displayName) ||
    normalizeText(user.parent?.fullName) ||
    normalizeText(user.athlete?.fullName) ||
    normalizeText(user.coach?.fullName) ||
    normalizeText(user.organization?.name) ||
    normalizeText(user.vendor?.businessName) ||
    normalizeText(user.email).split("@")[0] ||
    ""
  );
}

function mapAccountStatus(user: any): "active" | "inactive" {
  return user.isActive && !user.suspendedAt ? "active" : "inactive";
}

function mapDocumentStatus(user: any): AdminUserDocumentStatus {
  const raw =
    user.role === "parent"
      ? normalizeText(user.parent?.verification?.status).toLowerCase()
      : user.role === "athlete"
        ? normalizeText(user.athlete?.verification?.status).toLowerCase()
        : user.role === "coach"
          ? normalizeText(user.coach?.verification?.status).toLowerCase()
        : user.role === "organization"
          ? normalizeText(user.organization?.verification?.status).toLowerCase()
        : "";

  if (raw === "approved") return "approved";
  if (raw === "rejected") return "rejected";
  return "pending";
}

function getDocumentNotes(user: any) {
  return user.role === "parent"
    ? user.parent?.verification?.notes || ""
    : user.role === "athlete"
      ? user.athlete?.verification?.notes || ""
      : user.role === "coach"
        ? user.coach?.verification?.notes || ""
      : user.role === "organization"
        ? user.organization?.verification?.notes || ""
      : "";
}

function getVerificationState(user: any) {
  return user.role === "parent"
    ? user.parent?.verification || null
    : user.role === "athlete"
      ? user.athlete?.verification || null
      : user.role === "coach"
        ? user.coach?.verification || null
        : user.role === "organization"
          ? user.organization?.verification || null
          : null;
}

function getVerificationDocumentKey(user: any) {
  return normalizeText(getVerificationState(user)?.documentUrl);
}

function hasVerificationDocument(user: any) {
  return Boolean(getVerificationDocumentKey(user));
}

function mapDocumentVerifyRoleLabel(user: any) {
  return user.role === "parent"
    ? "Parent"
    : user.role === "athlete"
      ? "Athlete"
      : user.role === "coach"
        ? "Coach"
        : user.role === "organization"
          ? "Program Owner"
          : toTitleCase(user.role);
}

function getVerificationDocumentField(
  role: "parent" | "athlete" | "coach" | "organization",
) {
  return role === "parent"
    ? "parent.verification.documentUrl"
    : role === "athlete"
      ? "athlete.verification.documentUrl"
      : role === "coach"
        ? "coach.verification.documentUrl"
        : "organization.verification.documentUrl";
}

function getVerificationStatusField(
  role: "parent" | "athlete" | "coach" | "organization",
) {
  return role === "parent"
    ? "parent.verification.status"
    : role === "athlete"
      ? "athlete.verification.status"
      : role === "coach"
        ? "coach.verification.status"
        : "organization.verification.status";
}

function buildHasDocumentClause(
  role: "parent" | "athlete" | "coach" | "organization",
) {
  return {
    [getVerificationDocumentField(role)]: { $exists: true, $nin: ["", null] },
  };
}

function buildDocumentStatusClause(
  role: "parent" | "athlete" | "coach" | "organization",
  status: AdminUserDocumentStatus,
) {
  const field = getVerificationStatusField(role);

  if (status === "pending") {
    return {
      $or: [
        { [field]: { $in: ["pending", "none", null] } },
        { [field]: { $exists: false } },
      ],
    };
  }

  return { [field]: status };
}

function buildDocumentsVerifyScopeClause(
  query: AdminDocumentsVerifyQuery,
): Record<string, unknown> {
  const roles =
    query.tab === "programOwner"
      ? (["organization"] as const)
      : query.tab === "coach"
        ? (["coach"] as const)
        : (["parent", "athlete"] as const);

  const clauses = roles.map((role) => {
    const andClauses: Record<string, unknown>[] = [{ role }];
    andClauses.push(buildHasDocumentClause(role));

    if (query.status) {
      andClauses.push(buildDocumentStatusClause(role, query.status));
    }

    return andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
  });

  if (clauses.length === 1) {
    return clauses[0] as Record<string, unknown>;
  }

  return { $or: clauses };
}

function buildDocumentsVerifyFilter(query: AdminDocumentsVerifyQuery) {
  const andClauses: Record<string, unknown>[] = [
    buildDocumentsVerifyScopeClause(query),
  ];

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [
        { email: rx },
        { displayName: rx },
        { firstName: rx },
        { lastName: rx },
        { "parent.fullName": rx },
        { "athlete.fullName": rx },
        { "coach.fullName": rx },
        { "organization.name": rx },
      ],
    });
  }

  if (andClauses.length === 1) {
    return andClauses[0];
  }

  return { $and: andClauses };
}

async function resolveStoredDocumentUrl(value: unknown) {
  const normalized = normalizeText(value);
  if (!normalized) return "";
  if (isS3Key(normalized)) return resolveMediaUrl(normalized);
  if (/^https?:\/\//i.test(normalized)) return normalized;
  return "";
}

function deriveDocumentName(source: unknown) {
  const normalized = normalizeText(source);
  if (!normalized) return "Verification document";

  const withoutQuery = normalized.split("?")[0].split("#")[0];
  const candidate = withoutQuery.split("/").pop() || "";
  const decoded = candidate ? decodeURIComponent(candidate) : "";
  const prettified = decoded.replace(/[_-]+/g, " ").trim();

  return prettified || "Verification document";
}

async function resolveUserAvatar(user: any) {
  const candidate =
    normalizeText(user.avatarUrl) ||
    normalizeText(user.parent?.photoUrl) ||
    normalizeText(user.athlete?.photoUrl) ||
    normalizeText(user.coach?.photoUrl) ||
    normalizeText(user.organization?.photoUrl) ||
    normalizeText(user.vendor?.photoUrl);

  if (!candidate) return "";
  if (isS3Key(candidate)) return resolveMediaUrl(candidate);
  return candidate;
}

async function mapAdminUser(user: any) {
  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: user.role,
    status: mapAccountStatus(user),
    document: mapDocumentStatus(user),
    registrationDate: user.createdAt,
    avatarUrl: await resolveUserAvatar(user),
    isActive: !!user.isActive,
    isEmailVerified: !!user.isEmailVerified,
    suspendedAt: user.suspendedAt || null,
    displayName: normalizeText(user.displayName) || null,
    documentNotes: getDocumentNotes(user),
  };
}

async function mapDocumentsVerifyListItem(user: any) {
  const verification = getVerificationState(user);

  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: mapDocumentVerifyRoleLabel(user),
    status: mapDocumentStatus(user),
    submittedAt: verification?.submittedAt || null,
    reviewedAt: verification?.reviewedAt || null,
    documentsCount: hasVerificationDocument(user) ? 1 : 0,
    hasDocuments: hasVerificationDocument(user),
  };
}

async function mapDocumentsVerifyDetails(user: any) {
  const verification = getVerificationState(user);
  const documentKey = getVerificationDocumentKey(user);

  if (!documentKey) {
    throw new AppError(
      "Verification document not found",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  const documentUrl = await resolveStoredDocumentUrl(documentKey);
  if (!documentUrl) {
    throw new AppError(
      "Verification document URL could not be resolved",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: mapDocumentVerifyRoleLabel(user),
    status: mapDocumentStatus(user),
    submittedAt: verification?.submittedAt || null,
    reviewedAt: verification?.reviewedAt || null,
    notes: getDocumentNotes(user),
    documents: [
      {
        id: `${String(user._id)}:verification`,
        key: documentKey,
        name: deriveDocumentName(documentKey),
        sizeLabel: "Size unavailable",
        url: documentUrl,
      },
    ],
  };
}

function buildUsersFilter(query: AdminUsersQuery) {
  const andClauses: any[] = [];

  if (query.role) {
    andClauses.push({ role: query.role });
  }

  if (query.status === "active") {
    andClauses.push({ isActive: true, suspendedAt: null });
  } else if (query.status === "inactive") {
    andClauses.push({
      $or: [{ isActive: false }, { suspendedAt: { $ne: null } }],
    });
  }

  if (query.document) {
    const statuses =
      query.document === "pending"
        ? ["pending", "none"]
        : [query.document];

    andClauses.push({
      $or: [
        {
          role: "parent",
          "parent.verification.status": { $in: statuses },
        },
        {
          role: "athlete",
          "athlete.verification.status": { $in: statuses },
        },
        {
          role: "coach",
          ...(query.document === "pending"
            ? {
                $or: [
                  { "coach.verification.status": { $in: statuses } },
                  { "coach.verification.status": { $exists: false } },
                ],
              }
            : {
                "coach.verification.status": { $in: statuses },
              }),
        },
        {
          role: "organization",
          ...(query.document === "pending"
            ? {
                $or: [
                  { "organization.verification.status": { $in: statuses } },
                  { "organization.verification.status": { $exists: false } },
                ],
              }
            : {
                "organization.verification.status": { $in: statuses },
              }),
        },
      ],
    });
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [
        { email: rx },
        { displayName: rx },
        { firstName: rx },
        { lastName: rx },
        { "parent.fullName": rx },
        { "athlete.fullName": rx },
        { "coach.fullName": rx },
        { "organization.name": rx },
        { "vendor.businessName": rx },
      ],
    });
  }

  if (!andClauses.length) return {};
  if (andClauses.length === 1) return andClauses[0];
  return { $and: andClauses };
}

function buildProgramOwnersFilter(query: AdminProgramOwnersQuery) {
  const andClauses: any[] = [{ role: "organization" }];

  if (query.status === "active") {
    andClauses.push({ isActive: true, suspendedAt: null });
  } else if (query.status === "inactive") {
    andClauses.push({
      $or: [{ isActive: false }, { suspendedAt: { $ne: null } }],
    });
  }

  if (query.document === "pending") {
    andClauses.push({
      $or: [
        { "organization.verification.status": { $in: ["pending", "none", null] } },
        { "organization.verification.status": { $exists: false } },
      ],
    });
  } else if (query.document) {
    andClauses.push({
      "organization.verification.status": query.document,
    });
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [
        { email: rx },
        { displayName: rx },
        { firstName: rx },
        { lastName: rx },
        { "organization.name": rx },
        { "organization.cityLocation": rx },
      ],
    });
  }

  if (andClauses.length === 1) return andClauses[0];
  return { $and: andClauses };
}

function buildCoachesFilter(query: AdminCoachesQuery) {
  const andClauses: any[] = [{ role: "coach" }];

  if (query.status === "active") {
    andClauses.push({ isActive: true, suspendedAt: null });
  } else if (query.status === "inactive") {
    andClauses.push({
      $or: [{ isActive: false }, { suspendedAt: { $ne: null } }],
    });
  }

  if (query.document === "pending") {
    andClauses.push({
      $or: [
        { "coach.verification.status": { $in: ["pending", "none", null] } },
        { "coach.verification.status": { $exists: false } },
      ],
    });
  } else if (query.document) {
    andClauses.push({
      "coach.verification.status": query.document,
    });
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [
        { email: rx },
        { displayName: rx },
        { firstName: rx },
        { lastName: rx },
        { "coach.fullName": rx },
        { "coach.cityLocation": rx },
      ],
    });
  }

  if (andClauses.length === 1) return andClauses[0];
  return { $and: andClauses };
}

function toSafeNumber(value: unknown, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function getOrganizationBusinessName(user: any) {
  return (
    normalizeText(user.organization?.name) ||
    normalizeText(user.displayName) ||
    buildDisplayName(user)
  );
}

function formatProgramCategory(program: any) {
  const typeLabel = toTitleCase(program.type || program.programType);
  const sportLabel = toTitleCase(
    Array.isArray(program.sports) && program.sports.length
      ? program.sports[0]
      : program.sport,
  );

  if (typeLabel && sportLabel) return `${typeLabel} - ${sportLabel}`;
  return typeLabel || sportLabel || "";
}

function formatProgramLocation(program: any) {
  const addressLine = normalizeText(program.addressLine);
  const cityState = [normalizeText(program.city), normalizeText(program.state)]
    .filter(Boolean)
    .join(", ");
  return addressLine || cityState || "";
}

function formatProgramAgeGroup(program: any) {
  const ageGroups = Array.isArray(program.ageGroups)
    ? program.ageGroups.map((item: string) => normalizeText(item)).filter(Boolean)
    : [];
  return ageGroups.join(", ");
}

function formatCurrencyAmount(amount: number, currency = "USD") {
  const normalizedCurrency = normalizeText(currency) || "USD";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: normalizedCurrency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${normalizedCurrency} ${amount}`;
  }
}

function formatProgramPriceLine(program: any) {
  const pricing = Array.isArray(program.pricing) ? program.pricing : [];
  const numericEntries = pricing
    .map((item: any) => ({
      price: Number(item?.price),
      currency: normalizeText(item?.currency) || "USD",
      category: normalizeText(item?.category),
    }))
    .filter((item: { price: number }) => Number.isFinite(item.price));

  if (!numericEntries.length) return "";

  const prices = numericEntries.map((item: { price: number }) => item.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const currency = numericEntries[0].currency || "USD";
  const category = numericEntries[0].category;

  if (min === max) {
    return category
      ? `${formatCurrencyAmount(min, currency)}/${category.toLowerCase()}`
      : formatCurrencyAmount(min, currency);
  }

  return `${formatCurrencyAmount(min, currency)} - ${formatCurrencyAmount(max, currency)}`;
}

function mapProgramStatus(program: any): "active" | "inactive" {
  return normalizeText(program.status).toLowerCase() === "published"
    ? "active"
    : "inactive";
}

function buildCoachProgramFilter(coach: any) {
  const clauses: any[] = [];
  const coachId = String(coach?._id || "").trim();
  const email = normalizeText(coach?.email);
  const fullName = normalizeText(coach?.coach?.fullName) || buildDisplayName(coach);

  if (coachId && mongoose.isValidObjectId(coachId)) {
    clauses.push({ "headCoach.userId": new mongoose.Types.ObjectId(coachId) });
  }

  if (email) {
    clauses.push({
      "headCoach.email": new RegExp(`^${escapeRegex(email)}$`, "i"),
    });
  }

  if (fullName) {
    clauses.push({
      "headCoach.name": new RegExp(`^${escapeRegex(fullName)}$`, "i"),
    });
  }

  if (!clauses.length) {
    return { _id: { $exists: false } };
  }

  return { $or: clauses };
}

async function countProgramsByOwnerIds(ownerIds: string[]) {
  const objectIds = ownerIds
    .filter((ownerId) => mongoose.isValidObjectId(ownerId))
    .map((ownerId) => new mongoose.Types.ObjectId(ownerId));

  if (!objectIds.length) {
    return new Map<string, number>();
  }

  const rows = await Program.aggregate([
    { $match: { ownerId: { $in: objectIds } } },
    { $group: { _id: "$ownerId", count: { $sum: 1 } } },
  ]);

  return new Map<string, number>(
    rows.map((row: any) => [String(row._id), toSafeNumber(row.count)]),
  );
}

async function countWatchlistByProgramIds(programIds: string[]) {
  const objectIds = programIds
    .filter((programId) => mongoose.isValidObjectId(programId))
    .map((programId) => new mongoose.Types.ObjectId(programId));

  if (!objectIds.length) {
    return new Map<string, number>();
  }

  const rows = await Watchlist.aggregate([
    {
      $match: {
        targetType: "program",
        targetId: { $in: objectIds },
        $or: [{ kind: "watchlist" }, { kind: { $exists: false } }],
      },
    },
    { $group: { _id: "$targetId", count: { $sum: 1 } } },
  ]);

  return new Map<string, number>(
    rows.map((row: any) => [String(row._id), toSafeNumber(row.count)]),
  );
}

async function mapProgramOwnerSummary(user: any, programsCount = 0) {
  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    business: getOrganizationBusinessName(user),
    status: mapAccountStatus(user),
    document: mapDocumentStatus(user),
    registrationDate: user.createdAt,
    programsCount,
    avatarUrl: await resolveUserAvatar(user),
    role: user.role,
    documentVerification: {
      status: mapDocumentStatus(user),
      notes: getDocumentNotes(user),
    },
  };
}

async function mapCoachSummary(user: any) {
  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    status: mapAccountStatus(user),
    document: mapDocumentStatus(user),
    registrationDate: user.createdAt,
    avatar: await resolveUserAvatar(user),
    role: "Coach" as const,
    documentVerification: {
      status: mapDocumentStatus(user),
      notes: getDocumentNotes(user),
    },
  };
}

async function mapAdminProgramCard(program: any, watchlistCount = 0) {
  const imageKey =
    normalizeText(program.coverKey) || normalizeText(program.heroImageKey);
  const imageUrl = imageKey ? await resolveMediaUrl(imageKey) : "";

  return {
    id: String(program._id),
    ownerId: String(program.ownerId),
    title: program.name || "",
    category: formatProgramCategory(program),
    location: formatProgramLocation(program),
    ageGroup: formatProgramAgeGroup(program),
    status: mapProgramStatus(program),
    rating: toSafeNumber(program.ratingAgg?.overallAvg ?? program.ratingAvg, 0),
    heroImageUrl: imageUrl,
    thumbnailUrl: imageUrl,
    totalFollowers: toSafeNumber(program.followersCount, 0),
    watchlist: watchlistCount,
    profileViews: toSafeNumber(program.profileViews, 0),
    description: normalizeText(program.about),
  };
}

async function mapCoachProgramCard(program: any) {
  const imageKey =
    normalizeText(program.coverKey) || normalizeText(program.heroImageKey);
  const imageUrl = imageKey ? await resolveMediaUrl(imageKey) : "";

  return {
    id: String(program._id),
    title: program.name || "",
    image: imageUrl,
    status: mapProgramStatus(program),
    rating: toSafeNumber(program.ratingAgg?.overallAvg ?? program.ratingAvg, 0),
    metaLines: [
      formatProgramCategory(program),
      formatProgramLocation(program),
      formatProgramAgeGroup(program),
    ].filter(Boolean),
    priceLine: formatProgramPriceLine(program),
  };
}

export async function bootstrapAdmin(
  secret: string,
  email: string, 
  password: string,
) {
  if (secret !== env.ADMIN_BOOTSTRAP_SECRET)
    throw new AppError("Forbidden", 403, "FORBIDDEN");

  const exists = await UserModel.findOne({ role: "admin" }).lean();
  if (exists) throw new AppError("Admin already exists", 409, "CONFLICT");

  const passwordHash = await hashPassword(password);
  const admin = await AdminUserModel.create({
    role: "admin",
    email,
    passwordHash,
    isEmailVerified: true,
    admin: { permissions: ["*"] },
  });

  return { adminId: String(admin._id) };
}

export async function listUsers(query: AdminUsersQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  const filter = buildUsersFilter(query);

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select({
        email: 1,
        role: 1,
        isActive: 1,
        isEmailVerified: 1,
        suspendedAt: 1,
        createdAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        avatarUrl: 1,
        parent: 1,
        athlete: 1,
        coach: 1,
        organization: 1,
        vendor: 1,
      })
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: await Promise.all(items.map((item: any) => mapAdminUser(item))),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function getUserDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("User id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const user = await UserModel.findById(id)
    .select({
      email: 1,
      role: 1,
      isActive: 1,
      isEmailVerified: 1,
      suspendedAt: 1,
      createdAt: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      avatarUrl: 1,
      parent: 1,
      athlete: 1,
      coach: 1,
      organization: 1,
      vendor: 1,
    })
    .lean();

  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  const base = await mapAdminUser(user);

  return {
    ...base,
    documentVerification: {
      status: base.document,
      notes: getDocumentNotes(user),
    },
  };
}

export async function listDocumentsVerify(
  query: AdminDocumentsVerifyQuery = {},
) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  const filter = buildDocumentsVerifyFilter({
    ...query,
    tab: query.tab || "users",
  });

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select({
        email: 1,
        role: 1,
        createdAt: 1,
        updatedAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        parent: 1,
        athlete: 1,
        coach: 1,
        organization: 1,
      })
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    tab: query.tab || "users",
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: await Promise.all(
      items.map((item: any) => mapDocumentsVerifyListItem(item)),
    ),
  };
}

export async function getDocumentVerifyDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(
      "Document verification id is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const user = await UserModel.findById(id)
    .select({
      email: 1,
      role: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      parent: 1,
      athlete: 1,
      coach: 1,
      organization: 1,
    })
    .lean();

  if (!user || !isDocumentVerifyRole(user.role)) {
    throw new AppError(
      "Document verification record not found",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  return mapDocumentsVerifyDetails(user);
}

export async function updateDocumentVerifyStatus(
  id: string,
  status: unknown,
  notes?: UpdateAdminDocumentVerificationDTO["notes"],
) {
  const normalizedStatus = normalizeText(status).toLowerCase();
  if (normalizedStatus !== "approved" && normalizedStatus !== "rejected") {
    throw new AppError(
      "status must be approved or rejected",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const nextStatus =
    normalizedStatus as UpdateAdminDocumentVerificationDTO["status"];

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(
      "Document verification id is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const user = await UserModel.findById(id)
    .select({
      role: 1,
      parent: 1,
      athlete: 1,
      coach: 1,
      organization: 1,
    })
    .lean();

  if (!user || !isDocumentVerifyRole(user.role)) {
    throw new AppError(
      "Document verification record not found",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  if (!hasVerificationDocument(user)) {
    throw new AppError(
      "No verification document has been submitted",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  const sanitizedNotes = normalizeText(notes) || undefined;

  if (user.role === "parent") {
    await verifyParent(id, nextStatus, sanitizedNotes);
  } else if (user.role === "athlete") {
    await verifyAthlete(id, nextStatus, sanitizedNotes);
  } else if (user.role === "coach") {
    await verifyCoach(id, nextStatus, sanitizedNotes);
  } else {
    await verifyOrganization(id, nextStatus, sanitizedNotes);
  }

  return getDocumentVerifyDetails(id);
}

export async function listProgramOwners(query: AdminProgramOwnersQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  const filter = buildProgramOwnersFilter(query);

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select({
        email: 1,
        role: 1,
        isActive: 1,
        suspendedAt: 1,
        createdAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        avatarUrl: 1,
        organization: 1,
      })
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  const programsCountMap = await countProgramsByOwnerIds(
    items.map((item: any) => String(item._id)),
  );

  return {
    items: await Promise.all(
      items.map((item: any) =>
        mapProgramOwnerSummary(
          item,
          programsCountMap.get(String(item._id)) || 0,
        ),
      ),
    ),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function listCoaches(query: AdminCoachesQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  const filter = buildCoachesFilter(query);

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select({
        email: 1,
        role: 1,
        isActive: 1,
        suspendedAt: 1,
        createdAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        avatarUrl: 1,
        coach: 1,
      })
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: await Promise.all(items.map((item: any) => mapCoachSummary(item))),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function getProgramOwnerDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Program owner id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const owner = await OrganizationUserModel.findById(id)
    .select({
      email: 1,
      role: 1,
      isActive: 1,
      suspendedAt: 1,
      createdAt: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      avatarUrl: 1,
      organization: 1,
    })
    .lean();

  if (!owner) {
    throw new AppError("Program owner not found", 404, ERRORS.NOT_FOUND);
  }

  const programs = await Program.find({ ownerId: new mongoose.Types.ObjectId(id) })
    .sort({ updatedAt: -1, createdAt: -1 })
    .select({
      ownerId: 1,
      name: 1,
      type: 1,
      programType: 1,
      sports: 1,
      sport: 1,
      ageGroups: 1,
      status: 1,
      city: 1,
      state: 1,
      addressLine: 1,
      coverKey: 1,
      heroImageKey: 1,
      ratingAgg: 1,
      ratingAvg: 1,
      followersCount: 1,
      profileViews: 1,
      about: 1,
    })
    .lean();

  const watchlistCountMap = await countWatchlistByProgramIds(
    programs.map((program: any) => String(program._id)),
  );

  return {
    ...(await mapProgramOwnerSummary(owner, programs.length)),
    programs: await Promise.all(
      programs.map((program: any) =>
        mapAdminProgramCard(
          program,
          watchlistCountMap.get(String(program._id)) || 0,
        ),
      ),
    ),
  };
}

export async function getCoachDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Coach id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const coach = await CoachUserModel.findById(id)
    .select({
      email: 1,
      role: 1,
      isActive: 1,
      suspendedAt: 1,
      createdAt: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      avatarUrl: 1,
      coach: 1,
    })
    .lean();

  if (!coach) {
    throw new AppError("Coach not found", 404, ERRORS.NOT_FOUND);
  }

  const programs = await Program.find(buildCoachProgramFilter(coach))
    .sort({ updatedAt: -1, createdAt: -1 })
    .select({
      name: 1,
      type: 1,
      programType: 1,
      sports: 1,
      sport: 1,
      ageGroups: 1,
      status: 1,
      city: 1,
      state: 1,
      addressLine: 1,
      coverKey: 1,
      heroImageKey: 1,
      ratingAgg: 1,
      ratingAvg: 1,
      pricing: 1,
      headCoach: 1,
    })
    .lean();

  return {
    ...(await mapCoachSummary(coach)),
    programs: await Promise.all(
      programs.map((program: any) => mapCoachProgramCard(program)),
    ),
  };
}

export async function getAdminProgramDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Program id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const program = await Program.findById(id)
    .select({
      ownerId: 1,
      name: 1,
      type: 1,
      programType: 1,
      sports: 1,
      sport: 1,
      ageGroups: 1,
      status: 1,
      city: 1,
      state: 1,
      addressLine: 1,
      coverKey: 1,
      heroImageKey: 1,
      ratingAgg: 1,
      ratingAvg: 1,
      ratingCount: 1,
      followersCount: 1,
      profileViews: 1,
      about: 1,
      facilityMedia: 1,
    })
    .lean();

  if (!program) {
    throw new AppError("Program not found", 404, ERRORS.NOT_FOUND);
  }

  const [watchlistCountMap, ownerProgramsCountMap, owner] = await Promise.all([
    countWatchlistByProgramIds([String(program._id)]),
    countProgramsByOwnerIds([String(program.ownerId)]),
    UserModel.findById(program.ownerId)
      .select({
        email: 1,
        role: 1,
        isActive: 1,
        suspendedAt: 1,
        createdAt: 1,
        firstName: 1,
        lastName: 1,
        displayName: 1,
        avatarUrl: 1,
        organization: 1,
      })
      .lean(),
  ]);

  const base = await mapAdminProgramCard(
    program,
    watchlistCountMap.get(String(program._id)) || 0,
  );

  return {
    ...base,
    id: String(program._id),
    category: formatProgramCategory(program),
    location: formatProgramLocation(program),
    ageGroup: formatProgramAgeGroup(program),
    totalFollowers: toSafeNumber(program.followersCount, 0),
    watchlist: watchlistCountMap.get(String(program._id)) || 0,
    profileViews: toSafeNumber(program.profileViews, 0),
    ratingCount: toSafeNumber(
      program.ratingAgg?.totalReviews ?? program.ratingCount,
      0,
    ),
    facilityInformation: {
      mediaCount: Array.isArray(program.facilityMedia)
        ? program.facilityMedia.length
        : 0,
      hasInformation: Array.isArray(program.facilityMedia)
        ? program.facilityMedia.length > 0
        : false,
    },
    owner: owner
      ? await mapProgramOwnerSummary(
          owner,
          ownerProgramsCountMap.get(String(owner._id)) || 0,
        )
      : null,
  };
}

export async function listAdminProgramReviews(
  programId: string,
  query: AdminProgramReviewsQuery = {},
) {
  if (!mongoose.isValidObjectId(programId)) {
    throw new AppError("Program id is invalid", 422, ERRORS.VALIDATION_ERROR);
  }

  const exists = await Program.exists({ _id: new mongoose.Types.ObjectId(programId) });
  if (!exists) {
    throw new AppError("Program not found", 404, ERRORS.NOT_FOUND);
  }

  const reviewQuery = {
    page: query.page,
    limit: query.limit,
    state: query.state,
    sort: query.sortBy === "top" ? ("top" as const) : ("new" as const),
  };

  const data = await reviewsService.listProgramReviews(programId, reviewQuery, true);
  const authorIds = data.items
    .map((item: any) => normalizeText(item.author?.id))
    .filter(Boolean);

  const authors = await UserModel.find({ _id: { $in: authorIds } })
    .select({
      email: 1,
      role: 1,
      firstName: 1,
      lastName: 1,
      displayName: 1,
      avatarUrl: 1,
      parent: 1,
      athlete: 1,
      coach: 1,
      organization: 1,
      vendor: 1,
    })
    .lean();

  const authorMap = new Map<string, any>(
    authors.map((author: any) => [String(author._id), author]),
  );

  const items = await Promise.all(
    data.items.map(async (item: any) => {
      const author = item.author?.id ? authorMap.get(String(item.author.id)) : null;
      const response = item.coachResponse
        ? {
            authorLabel: "Your Response",
            text: item.coachResponse.text || "",
            date:
              item.coachResponse.updatedAt ||
              item.coachResponse.respondedAt ||
              item.updatedAt ||
              item.createdAt,
          }
        : undefined;

      return {
        id: item.id,
        programId: item.programId || programId,
        authorName: author ? buildDisplayName(author) : item.author?.name || "Anonymous user",
        authorAvatarUrl: author ? await resolveUserAvatar(author) : "",
        rating: toSafeNumber(item.overallRating, 0),
        date: item.createdAt,
        likes: 0,
        comments: 0,
        text: item.text || "",
        response,
        moderationState: item.moderation?.state || item.status || "pending",
      };
    }),
  );

  return {
    page: data.page,
    limit: data.limit,
    total: data.total,
    pages: Math.ceil(data.total / data.limit),
    items,
  };
}

export async function suspendUser(id: string, reason?: string) {
  await UserModel.findByIdAndUpdate(id, {
    suspendedAt: new Date(),
    suspensionReason: reason || "Suspended by admin",
  }, { new: true });

  createNotification({
    userId: id,
    type: "account_status",
    title: "Account suspended",
    message: reason || "Your account has been suspended by an admin.",
    entityType: "user",
    entityId: id,
  }).catch(() => null);

  return { suspended: true };
}

export async function unsuspendUser(id: string) {
  await UserModel.findByIdAndUpdate(id, {
    suspendedAt: null,
    suspensionReason: null,
  }, { new: true });

  createNotification({
    userId: id,
    type: "account_status",
    title: "Account reinstated",
    message: "Your account suspension has been lifted.",
    entityType: "user",
    entityId: id,
  }).catch(() => null);

  return { suspended: false };
}

export async function changeUserRole(id: string, role: unknown) {
  if (!isRole(role)) {
    throw new AppError("Invalid role", 422, "VALIDATION_ERROR");
  }

  const user = await UserModel.findByIdAndUpdate(
    id,
    { role },
    { new: true },
  ).lean();

  if (!user) throw new AppError("User not found", 404, "NOT_FOUND");

  return {
    id: String(user._id),
    role: user.role,
  };
}

export async function verifyParent(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await ParentUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "parent.verification.status": status,
        "parent.verification.reviewedAt": new Date(),
        "parent.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) throw new AppError("Parent not found", 404, "NOT_FOUND");

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function verifyAthlete(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await AthleteUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "athlete.verification.status": status,
        "athlete.verification.reviewedAt": new Date(),
        "athlete.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) throw new AppError("Athlete not found", 404, "NOT_FOUND");

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function verifyOrganization(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await OrganizationUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "organization.verification.status": status,
        "organization.verification.reviewedAt": new Date(),
        "organization.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) {
    throw new AppError("Program owner not found", 404, ERRORS.NOT_FOUND);
  }

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function verifyCoach(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await CoachUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "coach.verification.status": status,
        "coach.verification.reviewedAt": new Date(),
        "coach.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) {
    throw new AppError("Coach not found", 404, ERRORS.NOT_FOUND);
  }

  createNotification({
    userId: id,
    type: "verification_status",
    title: "Verification update",
    message: `Your verification status has been ${status}.`,
    entityType: "user",
    entityId: id,
    meta: { status, notes: notes ?? null },
  }).catch(() => null);

  return { status };
}

export async function listReviewModerationQueue(query: ModerationQueueQuery) {
  return reviewsService.listModerationQueue(query);
}

export async function approveReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "approved",
    reason,
  );
}

export async function rejectReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "rejected",
    reason,
  );
}

export async function flagReview(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  return reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "flagged",
    reason,
  );
}

export async function createAdminReviewResponse(
  adminUserId: string,
  reviewId: string,
  dto: { text: string },
) {
  const doc = await reviewsService.createCoachResponse(
    adminUserId,
    "admin",
    reviewId,
    dto,
  );

  return { id: String(doc._id) };
}

export async function updateAdminReviewResponse(
  adminUserId: string,
  reviewId: string,
  dto: { text: string },
) {
  const doc = await reviewsService.updateCoachResponse(
    adminUserId,
    "admin",
    reviewId,
    dto,
  );

  return { id: String(doc._id) };
}

