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
  VendorUserModel,
} from "../users/user.model";
import Review from "../reviews/review.model";
import * as reviewsService from "../reviews/reviews.service";
import { createNotification } from "../notifications/notifications.service";
import Program from "../programs/program.model";
import { ProgramFollowModel } from "../programs/programFollow.model";
import Provider from "../providers/provider.model";
import Watchlist from "../watchlist/watchlist.model";
import Taxonomy from "./taxonomy.model";
import type {
  AdminCoachesQuery,
  AdminDashboardQuery,
  AdminDocumentsVerifyQuery,
  AdminSportsCategoriesSearchQuery,
  AdminTaxonomyKind,
  AdminProgramOwnersQuery,
  AdminProgramReviewsQuery,
  AdminServiceProvidersQuery,
  AdminUserDocumentStatus,
  AdminUsersQuery,
  CreateAdminAgeGroupDTO,
  CreateAdminSportDTO,
  ModerationQueueQuery,
  UpdateAdminAgeGroupDTO,
  UpdateAdminDocumentVerificationDTO,
  UpdateAdminSportDTO,
} from "./admin.types";

const roleSet = new Set<string>(ROLES);
const documentVerifyRoleSet = new Set([
  "parent",
  "athlete",
  "coach",
  "organization",
  "vendor",
]);

function isRole(value: unknown): value is Role {
  return typeof value === "string" && roleSet.has(value);
}

function isDocumentVerifyRole(
  value: unknown,
): value is "parent" | "athlete" | "coach" | "organization" | "vendor" {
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

function normalizeTaxonomyName(value: unknown) {
  return normalizeText(value).toLowerCase();
}

function requireNormalizedText(value: unknown, fieldName: string, max = 120) {
  const normalized = normalizeText(value);
  if (!normalized) {
    throw new AppError(
      `${fieldName} is required`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  if (normalized.length > max) {
    throw new AppError(
      `${fieldName} must be at most ${max} characters`,
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return normalized;
}

function normalizeMongoStringExpression(expression: unknown) {
  return {
    $toLower: {
      $trim: {
        input: { $ifNull: [expression, ""] },
      },
    },
  };
}

function buildExactCaseInsensitiveRegex(value: string) {
  return new RegExp(`^${escapeRegex(normalizeText(value))}$`, "i");
}

function buildReplaceArrayValuePipeline(
  fieldPath: string,
  oldNormalized: string,
  nextValue: string,
) {
  return [
    {
      $set: {
        [fieldPath]: {
          $map: {
            input: { $ifNull: [`$${fieldPath}`, []] },
            as: "value",
            in: {
              $cond: [
                {
                  $eq: [
                    normalizeMongoStringExpression("$$value"),
                    oldNormalized,
                  ],
                },
                nextValue,
                "$$value",
              ],
            },
          },
        },
      },
    },
  ];
}

function buildReplaceScalarValuePipeline(
  fieldPath: string,
  oldNormalized: string,
  nextValue: string,
) {
  return [
    {
      $set: {
        [fieldPath]: {
          $cond: [
            {
              $eq: [
                normalizeMongoStringExpression(`$${fieldPath}`),
                oldNormalized,
              ],
            },
            nextValue,
            `$${fieldPath}`,
          ],
        },
      },
    },
  ];
}

async function runInTransaction<T>(
  runner: (session: mongoose.ClientSession) => Promise<T>,
) {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await runner(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function mapTaxonomySearchFilter(
  kind: AdminTaxonomyKind,
  query: AdminSportsCategoriesSearchQuery = {},
): any {
  const clauses: Record<string, unknown>[] = [{ kind }, { deletedAt: null }];

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    clauses.push(
      kind === "sport"
        ? {
            $or: [{ name: rx }, { icon: rx }, { description: rx }],
          }
        : {
            name: rx,
          },
    );
  }

  if (clauses.length === 1) {
    return clauses[0];
  }

  return { $and: clauses };
}

async function countProgramsByNormalizedSports(normalizedNames: string[]) {
  const targets = Array.from(
    new Set(
      normalizedNames
        .map((value) => normalizeTaxonomyName(value))
        .filter(Boolean),
    ),
  );

  if (!targets.length) {
    return new Map<string, number>();
  }

  const rows = await Program.aggregate([
    {
      $project: {
        values: {
          $setUnion: [
            {
              $map: {
                input: { $ifNull: ["$sports", []] },
                as: "value",
                in: normalizeMongoStringExpression("$$value"),
              },
            },
            {
              $let: {
                vars: {
                  single: normalizeMongoStringExpression("$sport"),
                },
                in: {
                  $cond: [{ $ne: ["$$single", ""] }, ["$$single"], []],
                },
              },
            },
          ],
        },
      },
    },
    { $unwind: "$values" },
    { $match: { values: { $in: targets } } },
    { $group: { _id: "$values", count: { $sum: 1 } } },
  ]);

  return new Map<string, number>(
    rows.map((row: any) => [String(row._id), toSafeNumber(row.count)]),
  );
}

async function countProgramsByNormalizedAgeGroups(normalizedNames: string[]) {
  const targets = Array.from(
    new Set(
      normalizedNames
        .map((value) => normalizeTaxonomyName(value))
        .filter(Boolean),
    ),
  );

  if (!targets.length) {
    return new Map<string, number>();
  }

  const rows = await Program.aggregate([
    {
      $project: {
        values: {
          $map: {
            input: { $ifNull: ["$ageGroups", []] },
            as: "value",
            in: normalizeMongoStringExpression("$$value"),
          },
        },
      },
    },
    { $unwind: "$values" },
    { $match: { values: { $in: targets } } },
    { $group: { _id: "$values", count: { $sum: 1 } } },
  ]);

  return new Map<string, number>(
    rows.map((row: any) => [String(row._id), toSafeNumber(row.count)]),
  );
}

async function mapSportTaxonomyItem(item: any, programsCount = 0) {
  return {
    id: String(item._id),
    name: item.name || "",
    icon: item.icon || "",
    description: item.description || "",
    isActive: !!item.isActive,
    programsCount,
  };
}

async function mapAgeGroupTaxonomyItem(item: any, programsCount = 0) {
  return {
    id: String(item._id),
    label: item.name || "",
    isActive: !!item.isActive,
    programsCount,
  };
}

async function getTaxonomyDocById(
  id: string,
  kind: AdminTaxonomyKind,
  session?: mongoose.ClientSession,
) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`${kind} id is invalid`, 422, ERRORS.VALIDATION_ERROR);
  }

  const doc: any = await Taxonomy.findOne({
    _id: new mongoose.Types.ObjectId(id),
    kind,
    deletedAt: null,
  }).session(session || null);

  if (!doc) {
    throw new AppError(
      `${kind === "sport" ? "Sport" : "Age group"} not found`,
      404,
      ERRORS.NOT_FOUND,
    );
  }

  return doc;
}

async function getMappedTaxonomyById(id: string, kind: AdminTaxonomyKind) {
  const doc = await getTaxonomyDocById(id, kind);
  const normalized = normalizeTaxonomyName(doc.name);

  const counts =
    kind === "sport"
      ? await countProgramsByNormalizedSports([normalized])
      : await countProgramsByNormalizedAgeGroups([normalized]);

  return kind === "sport"
    ? mapSportTaxonomyItem(doc.toObject(), counts.get(normalized) || 0)
    : mapAgeGroupTaxonomyItem(doc.toObject(), counts.get(normalized) || 0);
}

function throwDuplicateTaxonomyError(kind: AdminTaxonomyKind) {
  throw new AppError(
    `${kind === "sport" ? "Sport" : "Age group"} already exists`,
    409,
    ERRORS.CONFLICT,
  );
}

async function cascadeSportRename(
  oldName: string,
  oldNormalized: string,
  nextName: string,
  session: mongoose.ClientSession,
) {
  const exactRegex = buildExactCaseInsensitiveRegex(oldName);

  await Promise.all([
    Program.updateMany(
      {
        $or: [
          { sports: exactRegex },
          { sport: exactRegex },
          { "headCoach.sport": exactRegex },
        ],
      },
      buildReplaceArrayValuePipeline("sports", oldNormalized, nextName),
      { session },
    ),
    Program.updateMany(
      { sport: exactRegex },
      buildReplaceScalarValuePipeline("sport", oldNormalized, nextName),
      { session },
    ),
    Program.updateMany(
      { "headCoach.sport": exactRegex },
      buildReplaceScalarValuePipeline(
        "headCoach.sport",
        oldNormalized,
        nextName,
      ),
      { session },
    ),
    Provider.updateMany(
      { sports: exactRegex },
      buildReplaceArrayValuePipeline("sports", oldNormalized, nextName),
      { session },
    ),
    ParentUserModel.updateMany(
      { "parent.sportInterests": exactRegex },
      buildReplaceArrayValuePipeline(
        "parent.sportInterests",
        oldNormalized,
        nextName,
      ),
      { session },
    ),
    AthleteUserModel.updateMany(
      { "athlete.sport": exactRegex },
      buildReplaceScalarValuePipeline("athlete.sport", oldNormalized, nextName),
      { session },
    ),
    CoachUserModel.updateMany(
      { "coach.sports": exactRegex },
      buildReplaceArrayValuePipeline("coach.sports", oldNormalized, nextName),
      { session },
    ),
  ]);
}

async function cascadeAgeGroupRename(
  oldName: string,
  oldNormalized: string,
  nextName: string,
  session: mongoose.ClientSession,
) {
  const exactRegex = buildExactCaseInsensitiveRegex(oldName);

  await Promise.all([
    Program.updateMany(
      { ageGroups: exactRegex },
      buildReplaceArrayValuePipeline("ageGroups", oldNormalized, nextName),
      { session },
    ),
    Provider.updateMany(
      { ageGroups: exactRegex },
      buildReplaceArrayValuePipeline("ageGroups", oldNormalized, nextName),
      { session },
    ),
  ]);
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
            : user.role === "vendor"
              ? normalizeText(user.vendor?.verification?.status).toLowerCase()
              : "";

  if (raw === "approved") return "approved";
  if (raw === "rejected") return "rejected";
  if (raw === "none") return "none";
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
          : user.role === "vendor"
            ? user.vendor?.verification?.notes || ""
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
          : user.role === "vendor"
            ? user.vendor?.verification || null
            : null;
}

function getVerificationDocumentKeys(user: any): string[] {
  if (user.role === "vendor") {
    const urls = (user.vendor?.verification?.documentUrls || []) as unknown[];
    return urls.map(normalizeText).filter(Boolean);
  }
  const singleKey = normalizeText(getVerificationState(user)?.documentUrl);
  return singleKey ? [singleKey] : [];
}

function getVerificationDocumentKey(user: any) {
  return getVerificationDocumentKeys(user)[0] || "";
}

function hasVerificationDocument(user: any) {
  return getVerificationDocumentKeys(user).length > 0;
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
          : user.role === "vendor"
            ? "Vendor"
            : toTitleCase(user.role);
}

function getVerificationDocumentField(
  role: "parent" | "athlete" | "coach" | "organization" | "vendor",
) {
  return role === "parent"
    ? "parent.verification.documentUrl"
    : role === "athlete"
      ? "athlete.verification.documentUrl"
      : role === "coach"
        ? "coach.verification.documentUrl"
        : role === "vendor"
          ? "vendor.verification.documentUrls"
          : "organization.verification.documentUrl";
}

function getVerificationStatusField(
  role: "parent" | "athlete" | "coach" | "organization" | "vendor",
) {
  return role === "parent"
    ? "parent.verification.status"
    : role === "athlete"
      ? "athlete.verification.status"
      : role === "coach"
        ? "coach.verification.status"
        : role === "vendor"
          ? "vendor.verification.status"
          : "organization.verification.status";
}

function buildHasDocumentClause(
  role: "parent" | "athlete" | "coach" | "organization" | "vendor",
) {
  if (role === "vendor") {
    // vendor uses an array of document URLs — check at least one element exists
    return { "vendor.verification.documentUrls.0": { $exists: true } };
  }
  return {
    [getVerificationDocumentField(role)]: { $exists: true, $nin: ["", null] },
  };
}

function buildDocumentStatusClause(
  role: "parent" | "athlete" | "coach" | "organization" | "vendor",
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

  if (status === "none") {
    return {
      $or: [
        { [field]: { $in: ["none", null] } },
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
        : query.tab === "vendor"
          ? (["vendor"] as const)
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
        { "vendor.businessName": rx },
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
  const docKeys = getVerificationDocumentKeys(user);

  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: mapDocumentVerifyRoleLabel(user),
    status: mapDocumentStatus(user),
    submittedAt: verification?.submittedAt || null,
    reviewedAt: verification?.reviewedAt || null,
    documentsCount: docKeys.length,
    hasDocuments: docKeys.length > 0,
  };
}

async function mapDocumentsVerifyDetails(user: any) {
  const verification = getVerificationState(user);
  const documentKeys = getVerificationDocumentKeys(user);

  if (!documentKeys.length) {
    throw new AppError(
      "Verification document not found",
      404,
      ERRORS.NOT_FOUND,
    );
  }

  const documentUrls = await Promise.all(
    documentKeys.map((key) => resolveStoredDocumentUrl(key)),
  );

  return {
    id: String(user._id),
    name: buildDisplayName(user),
    email: user.email || "",
    role: mapDocumentVerifyRoleLabel(user),
    status: mapDocumentStatus(user),
    submittedAt: verification?.submittedAt || null,
    reviewedAt: verification?.reviewedAt || null,
    notes: getDocumentNotes(user),
    documents: documentKeys.map((key, i) => ({
      id: `${String(user._id)}:verification:${i}`,
      key,
      name: deriveDocumentName(key),
      sizeLabel: "Size unavailable",
      url: documentUrls[i] || "",
    })),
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
      query.document === "pending" ? ["pending", "none"] : [query.document];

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
        {
          "organization.verification.status": {
            $in: ["pending", "none", null],
          },
        },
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
    ? program.ageGroups
        .map((item: string) => normalizeText(item))
        .filter(Boolean)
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

function buildCoachProgramFilter(coach: any): any {
  const clauses: any[] = [];
  const coachId = String(coach?._id || "").trim();
  const email = normalizeText(coach?.email);
  const fullName =
    normalizeText(coach?.coach?.fullName) || buildDisplayName(coach);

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

const DASHBOARD_MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function normalizeDashboardLimit(value: unknown, fallback: number) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return fallback;
  }

  return Math.min(20, Math.max(1, Math.trunc(numeric)));
}

function getDashboardYearRange(year: number) {
  return {
    start: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0)),
  };
}

function getDashboardProgramSportLabel(program: any) {
  const sport =
    Array.isArray(program?.sports) && program.sports.length
      ? program.sports[0]
      : program?.sport;

  return toTitleCase(sport);
}

function getDashboardProgramReviewsCount(program: any) {
  return toSafeNumber(
    program?.ratingAgg?.totalReviews ?? program?.ratingCount,
    0,
  );
}

function getDashboardProgramRating(program: any) {
  return toSafeNumber(program?.ratingAgg?.overallAvg ?? program?.ratingAvg, 0);
}

function mapDashboardProgramOwnerName(owner: any) {
  if (!owner) return "";
  return owner.role === "organization"
    ? getOrganizationBusinessName(owner)
    : buildDisplayName(owner);
}

function buildDashboardCards(stats: {
  totalActiveUsers: number;
  totalReviews: number;
  verifiedRequests: number;
  totalActiveServiceProviders: number;
  pendingProgramRequests: number;
  pendingVerifiedRequests: number;
}) {
  return [
    {
      key: "totalActiveUsers",
      label: "Total Active Users",
      value: stats.totalActiveUsers,
      iconKey: "users" as const,
    },
    {
      key: "totalReviews",
      label: "Total Reviews",
      value: stats.totalReviews,
      iconKey: "reviews" as const,
    },
    {
      key: "verifiedRequests",
      label: "Verified Requests",
      value: stats.verifiedRequests,
      iconKey: "verified" as const,
    },
    {
      key: "totalActiveServiceProviders",
      label: "Total Active Service Providers",
      value: stats.totalActiveServiceProviders,
      iconKey: "providers" as const,
    },
    {
      key: "pendingProgramRequests",
      label: "Pending Program Requests",
      value: stats.pendingProgramRequests,
      iconKey: "programRequests" as const,
    },
    {
      key: "pendingVerifiedRequests",
      label: "Pending Verified Requests",
      value: stats.pendingVerifiedRequests,
      iconKey: "pendingVerify" as const,
    },
  ];
}

async function countDocumentVerificationRequestsByStatus(
  status: "approved" | "pending",
) {
  const statusFilter = status === "pending" ? "pending" : "approved";

  const [parentCount, athleteCount, coachCount, organizationCount, vendorCount] =
    await Promise.all([
      ParentUserModel.countDocuments({
        "parent.verification.status": statusFilter,
        "parent.verification.documentUrl": { $exists: true, $ne: null },
      }),
      AthleteUserModel.countDocuments({
        "athlete.verification.status": statusFilter,
        "athlete.verification.documentUrl": { $exists: true, $ne: null },
      }),
      CoachUserModel.countDocuments({
        "coach.verification.status": statusFilter,
        "coach.verification.documentUrl": { $exists: true, $ne: null },
      }),
      OrganizationUserModel.countDocuments({
        "organization.verification.status": statusFilter,
        "organization.verification.documentUrl": { $exists: true, $ne: null },
      }),
      VendorUserModel.countDocuments({
        "vendor.verification.status": statusFilter,
        "vendor.verification.documentUrls.0": { $exists: true },
      }),
    ]);

  return (
    toSafeNumber(parentCount) +
    toSafeNumber(athleteCount) +
    toSafeNumber(coachCount) +
    toSafeNumber(organizationCount) +
    toSafeNumber(vendorCount)
  );
}

async function countDistinctFollowersByProgramIds(programIds: string[]) {
  const objectIds = programIds
    .filter((programId) => mongoose.isValidObjectId(programId))
    .map((programId) => new mongoose.Types.ObjectId(programId));

  if (!objectIds.length) {
    return new Map<string, number>();
  }

  const [programFollowPairs, watchlistFollowPairs] = await Promise.all([
    ProgramFollowModel.aggregate([
      { $match: { programId: { $in: objectIds } } },
      {
        $group: {
          _id: {
            programId: "$programId",
            userId: "$userId",
          },
        },
      },
    ]),
    Watchlist.aggregate([
      {
        $match: {
          targetType: "program",
          kind: "follow",
          targetId: { $in: objectIds },
        },
      },
      {
        $group: {
          _id: {
            programId: "$targetId",
            userId: "$userId",
          },
        },
      },
    ]),
  ]);

  const counts = new Map<string, Set<string>>();

  const appendPair = (pair: any) => {
    const programId = String(pair?._id?.programId || "");
    const userId = String(pair?._id?.userId || "");
    if (!programId || !userId) return;

    const existing = counts.get(programId) || new Set<string>();
    existing.add(userId);
    counts.set(programId, existing);
  };

  programFollowPairs.forEach(appendPair);
  watchlistFollowPairs.forEach(appendPair);

  return new Map<string, number>(
    Array.from(counts.entries()).map(([programId, users]) => [
      programId,
      users.size,
    ]),
  );
}

async function getDashboardReviewTrends(year: number) {
  const { start, end } = getDashboardYearRange(year);

  const rows = await Review.aggregate([
    {
      $match: {
        deletedAt: null,
        createdAt: {
          $gte: start,
          $lt: end,
        },
      },
    },
    {
      $group: {
        _id: { $month: "$createdAt" },
        count: { $sum: 1 },
      },
    },
  ]);

  const monthlyCounts = new Map<number, number>(
    rows.map((row: any) => [toSafeNumber(row._id), toSafeNumber(row.count)]),
  );

  return DASHBOARD_MONTH_LABELS.map((month, index) => ({
    month,
    value: monthlyCounts.get(index + 1) || 0,
  }));
}

async function getDashboardTopRatedPrograms(limit: number) {
  const programs = await Program.find({
    status: "published",
    $or: [
      { "ratingAgg.totalReviews": { $gt: 0 } },
      { ratingCount: { $gt: 0 } },
    ],
  })
    .sort({
      "ratingAgg.overallAvg": -1,
      ratingAvg: -1,
      "ratingAgg.totalReviews": -1,
      ratingCount: -1,
      followersCount: -1,
      updatedAt: -1,
    })
    .limit(limit)
    .select({
      ownerId: 1,
      name: 1,
      sports: 1,
      sport: 1,
      ratingAgg: 1,
      ratingAvg: 1,
      ratingCount: 1,
      followersCount: 1,
    })
    .lean();

  const ownerIds = Array.from(
    new Set(
      programs
        .map((program: any) => String(program.ownerId || ""))
        .filter(Boolean),
    ),
  );

  const owners = ownerIds.length
    ? await UserModel.find({ _id: { $in: ownerIds } })
        .select({
          role: 1,
          email: 1,
          firstName: 1,
          lastName: 1,
          displayName: 1,
          organization: 1,
        })
        .lean()
    : [];

  const ownerMap = new Map<string, any>(
    owners.map((owner: any) => [String(owner._id), owner]),
  );

  return programs.map((program: any) => ({
    id: String(program._id),
    programName: program.name || "",
    rating: getDashboardProgramRating(program),
    reviews: getDashboardProgramReviewsCount(program),
    category: getDashboardProgramSportLabel(program),
    owner:
      mapDashboardProgramOwnerName(ownerMap.get(String(program.ownerId))) ||
      "Unknown",
  }));
}

async function getDashboardMostActivePrograms(limit: number) {
  const candidateLimit = Math.max(limit * 6, 25);

  const programs = await Program.find({ status: "published" })
    .sort({
      "ratingAgg.totalReviews": -1,
      ratingCount: -1,
      followersCount: -1,
      lastActivityAt: -1,
      profileViews: -1,
    })
    .limit(candidateLimit)
    .select({
      name: 1,
      ratingAgg: 1,
      ratingCount: 1,
      followersCount: 1,
      profileViews: 1,
      lastActivityAt: 1,
    })
    .lean();

  const followerCounts = await countDistinctFollowersByProgramIds(
    programs.map((program: any) => String(program._id)),
  );

  return programs
    .map((program: any) => {
      const dedupedFollowers = followerCounts.get(String(program._id)) || 0;
      const followers = Math.max(
        dedupedFollowers,
        toSafeNumber(program.followersCount, 0),
      );
      const reviews = getDashboardProgramReviewsCount(program);
      const score =
        followers + reviews * 5 + toSafeNumber(program.profileViews, 0) * 0.05;

      return {
        id: String(program._id),
        programName: program.name || "",
        reviews,
        followers,
        _score: score,
        _lastActivityAt: program.lastActivityAt
          ? new Date(program.lastActivityAt).getTime()
          : 0,
      };
    })
    .sort((left, right) => {
      if (right._score !== left._score) {
        return right._score - left._score;
      }

      if (right.followers !== left.followers) {
        return right.followers - left.followers;
      }

      if (right.reviews !== left.reviews) {
        return right.reviews - left.reviews;
      }

      return right._lastActivityAt - left._lastActivityAt;
    })
    .slice(0, limit)
    .map(({ _score, _lastActivityAt, ...program }) => program);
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

export async function getDashboard(query: AdminDashboardQuery = {}) {
  const year = Number.isFinite(Number(query.year))
    ? Math.trunc(Number(query.year))
    : new Date().getUTCFullYear();
  const topLimit = normalizeDashboardLimit(query.topLimit, 6);
  const activeLimit = normalizeDashboardLimit(query.activeLimit, 5);

  const [
    totalActiveUsers,
    totalReviews,
    verifiedRequests,
    totalActiveServiceProviders,
    pendingProgramRequests,
    pendingVerifiedRequests,
    reviewTrends,
    topRatedPrograms,
    mostActivePrograms,
  ] = await Promise.all([
    UserModel.countDocuments({
      role: { $ne: "admin" },
      isActive: true,
      suspendedAt: null,
    }),
    Review.countDocuments({ deletedAt: null }),
    countDocumentVerificationRequestsByStatus("approved"),
    Provider.countDocuments({ status: "published" }),
    Program.countDocuments({ status: "published", verified: false }),
    countDocumentVerificationRequestsByStatus("pending"),
    getDashboardReviewTrends(year),
    getDashboardTopRatedPrograms(topLimit),
    getDashboardMostActivePrograms(activeLimit),
  ]);

  const stats = {
    totalActiveUsers: toSafeNumber(totalActiveUsers),
    totalReviews: toSafeNumber(totalReviews),
    verifiedRequests: toSafeNumber(verifiedRequests),
    totalActiveServiceProviders: toSafeNumber(totalActiveServiceProviders),
    pendingProgramRequests: toSafeNumber(pendingProgramRequests),
    pendingVerifiedRequests: toSafeNumber(pendingVerifiedRequests),
  };

  return {
    year,
    generatedAt: new Date(),
    cards: buildDashboardCards(stats),
    stats,
    reviewTrends,
    topRatedPrograms,
    mostActivePrograms,
  };
}

export async function listUsers(query: AdminUsersQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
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
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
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
        vendor: 1,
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
      vendor: 1,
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
      vendor: 1,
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
  } else if (user.role === "vendor") {
    await verifyVendor(id, nextStatus, sanitizedNotes);
  } else {
    await verifyOrganization(id, nextStatus, sanitizedNotes);
  }

  return getDocumentVerifyDetails(id);
}

export async function listSportsCategories(
  query: AdminSportsCategoriesSearchQuery = {},
) {
  const items = await Taxonomy.find(mapTaxonomySearchFilter("sport", query))
    .sort({ isActive: -1, name: 1, createdAt: 1 })
    .lean();

  const counts = await countProgramsByNormalizedSports(
    items.map((item: any) => item.normalizedName || item.name),
  );

  return {
    total: items.length,
    items: await Promise.all(
      items.map((item: any) =>
        mapSportTaxonomyItem(
          item,
          counts.get(normalizeTaxonomyName(item.normalizedName || item.name)) ||
            0,
        ),
      ),
    ),
  };
}

export async function createSportCategory(
  adminUserId: string,
  dto: CreateAdminSportDTO,
) {
  const name = requireNormalizedText(dto.name, "name", 80);
  const icon = requireNormalizedText(dto.icon, "icon", 24);
  const description = requireNormalizedText(
    dto.description,
    "description",
    500,
  );
  const normalizedName = normalizeTaxonomyName(name);
  const adminId = new mongoose.Types.ObjectId(adminUserId);

  try {
    const doc = await Taxonomy.create({
      kind: "sport",
      name,
      normalizedName,
      icon,
      description,
      isActive: dto.isActive ?? true,
      createdBy: adminId,
      updatedBy: adminId,
    });

    return mapSportTaxonomyItem(doc.toObject(), 0);
  } catch (err: any) {
    if (err?.code === 11000) {
      throwDuplicateTaxonomyError("sport");
    }
    throw err;
  }
}

export async function updateSportCategory(
  adminUserId: string,
  id: string,
  dto: UpdateAdminSportDTO,
) {
  if (
    dto.name === undefined &&
    dto.icon === undefined &&
    dto.description === undefined &&
    dto.isActive === undefined
  ) {
    throw new AppError(
      "At least one sport field is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  try {
    return await runInTransaction(async (session) => {
      const doc = await getTaxonomyDocById(id, "sport", session);
      const currentName = doc.name;
      const nextName =
        dto.name !== undefined
          ? requireNormalizedText(dto.name, "name", 80)
          : currentName;
      const nameChanged = nextName !== currentName;

      doc.name = nextName;
      doc.normalizedName = normalizeTaxonomyName(nextName);
      if (dto.icon !== undefined) {
        doc.icon = requireNormalizedText(dto.icon, "icon", 24);
      }
      if (dto.description !== undefined) {
        doc.description = requireNormalizedText(
          dto.description,
          "description",
          500,
        );
      }
      if (dto.isActive !== undefined) {
        doc.isActive = !!dto.isActive;
      }
      doc.updatedBy = new mongoose.Types.ObjectId(adminUserId);

      await doc.save({ session });

      if (nameChanged) {
        await cascadeSportRename(
          currentName,
          normalizeTaxonomyName(currentName),
          nextName,
          session,
        );
      }

      return doc;
    }).then(() => getMappedTaxonomyById(id, "sport"));
  } catch (err: any) {
    if (err?.code === 11000) {
      throwDuplicateTaxonomyError("sport");
    }
    throw err;
  }
}

export async function deleteSportCategory(adminUserId: string, id: string) {
  const doc = await getTaxonomyDocById(id, "sport");
  doc.deletedAt = new Date();
  doc.updatedBy = new mongoose.Types.ObjectId(adminUserId);
  await doc.save();

  return { deleted: true, id: String(doc._id) };
}

export async function listAgeGroupsCategories(
  query: AdminSportsCategoriesSearchQuery = {},
) {
  const items = await Taxonomy.find(mapTaxonomySearchFilter("ageGroup", query))
    .sort({ isActive: -1, name: 1, createdAt: 1 })
    .lean();

  const counts = await countProgramsByNormalizedAgeGroups(
    items.map((item: any) => item.normalizedName || item.name),
  );

  return {
    total: items.length,
    items: await Promise.all(
      items.map((item: any) =>
        mapAgeGroupTaxonomyItem(
          item,
          counts.get(normalizeTaxonomyName(item.normalizedName || item.name)) ||
            0,
        ),
      ),
    ),
  };
}

export async function createAgeGroupCategory(
  adminUserId: string,
  dto: CreateAdminAgeGroupDTO,
) {
  const label = requireNormalizedText(dto.label, "label", 40);
  const normalizedName = normalizeTaxonomyName(label);
  const adminId = new mongoose.Types.ObjectId(adminUserId);

  try {
    const doc = await Taxonomy.create({
      kind: "ageGroup",
      name: label,
      normalizedName,
      isActive: dto.isActive ?? true,
      createdBy: adminId,
      updatedBy: adminId,
    });

    return mapAgeGroupTaxonomyItem(doc.toObject(), 0);
  } catch (err: any) {
    if (err?.code === 11000) {
      throwDuplicateTaxonomyError("ageGroup");
    }
    throw err;
  }
}

export async function updateAgeGroupCategory(
  adminUserId: string,
  id: string,
  dto: UpdateAdminAgeGroupDTO,
) {
  if (dto.label === undefined && dto.isActive === undefined) {
    throw new AppError(
      "At least one age group field is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  try {
    return await runInTransaction(async (session) => {
      const doc = await getTaxonomyDocById(id, "ageGroup", session);
      const currentName = doc.name;
      const nextName =
        dto.label !== undefined
          ? requireNormalizedText(dto.label, "label", 40)
          : currentName;
      const nameChanged = nextName !== currentName;

      doc.name = nextName;
      doc.normalizedName = normalizeTaxonomyName(nextName);
      if (dto.isActive !== undefined) {
        doc.isActive = !!dto.isActive;
      }
      doc.updatedBy = new mongoose.Types.ObjectId(adminUserId);

      await doc.save({ session });

      if (nameChanged) {
        await cascadeAgeGroupRename(
          currentName,
          normalizeTaxonomyName(currentName),
          nextName,
          session,
        );
      }

      return doc;
    }).then(() => getMappedTaxonomyById(id, "ageGroup"));
  } catch (err: any) {
    if (err?.code === 11000) {
      throwDuplicateTaxonomyError("ageGroup");
    }
    throw err;
  }
}

export async function deleteAgeGroupCategory(adminUserId: string, id: string) {
  const doc = await getTaxonomyDocById(id, "ageGroup");
  doc.deletedAt = new Date();
  doc.updatedBy = new mongoose.Types.ObjectId(adminUserId);
  await doc.save();

  return { deleted: true, id: String(doc._id) };
}

export async function listProgramOwners(query: AdminProgramOwnersQuery = {}) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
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
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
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
    throw new AppError(
      "Program owner id is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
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

  const programs = await Program.find({
    ownerId: new mongoose.Types.ObjectId(id),
  })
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

  const exists = await Program.exists({
    _id: new mongoose.Types.ObjectId(programId),
  });
  if (!exists) {
    throw new AppError("Program not found", 404, ERRORS.NOT_FOUND);
  }

  const reviewQuery = {
    page: query.page,
    limit: query.limit,
    state: query.state,
    sort: query.sortBy === "top" ? ("top" as const) : ("new" as const),
  };

  const data = await reviewsService.listProgramReviews(
    programId,
    reviewQuery,
    true,
  );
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
      const author = item.author?.id
        ? authorMap.get(String(item.author.id))
        : null;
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
        authorName: author
          ? buildDisplayName(author)
          : item.author?.name || "Anonymous user",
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
  await UserModel.findByIdAndUpdate(
    id,
    {
      suspendedAt: new Date(),
      suspensionReason: reason || "Suspended by admin",
    },
    { new: true },
  );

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
  await UserModel.findByIdAndUpdate(
    id,
    {
      suspendedAt: null,
      suspensionReason: null,
    },
    { new: true },
  );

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

export async function verifyVendor(
  id: string,
  status: "approved" | "rejected",
  notes?: string,
) {
  const user = await VendorUserModel.findByIdAndUpdate(
    id,
    {
      $set: {
        "vendor.verification.status": status,
        "vendor.verification.reviewedAt": new Date(),
        "vendor.verification.notes": notes ?? null,
      },
    },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!user) {
    throw new AppError("Vendor not found", 404, ERRORS.NOT_FOUND);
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

function buildServiceProvidersFilter(query: AdminServiceProvidersQuery) {
  const andClauses: any[] = [];

  if (query.status === "active") {
    andClauses.push({ status: "published" });
  } else if (query.status === "inactive") {
    andClauses.push({ status: "draft" });
  }

  if (query.q) {
    const rx = new RegExp(escapeRegex(normalizeText(query.q)), "i");
    andClauses.push({
      $or: [{ displayName: rx }, { email: rx }, { category: rx }, { city: rx }],
    });
  }

  if (!andClauses.length) return {};
  if (andClauses.length === 1) return andClauses[0];
  return { $and: andClauses };
}

function mapServiceProviderStatus(provider: any): "active" | "inactive" {
  return provider.status === "published" ? "active" : "inactive";
}

function buildProviderAddress(provider: any): string {
  return [provider.addressLine, provider.city, provider.state]
    .filter(Boolean)
    .join(", ");
}

async function mapServiceProviderItem(provider: any) {
  const avatarKey = normalizeText(provider.avatarKey);
  const avatarUrl = avatarKey ? await resolveMediaUrl(avatarKey) : "";

  return {
    id: String(provider._id),
    name: normalizeText(provider.displayName),
    email: normalizeText(provider.email),
    category: normalizeText(provider.category || provider.title),
    status: mapServiceProviderStatus(provider),
    registrationDate: provider.createdAt,
    avatar: avatarUrl,
    contactNumber: normalizeText(provider.phone),
    address: buildProviderAddress(provider),
    description: normalizeText(provider.bio || provider.description),
    verified: !!provider.verified,
  };
}

export async function listServiceProviders(
  query: AdminServiceProvidersQuery = {},
) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 10)));
  const skip = (page - 1) * limit;
  const filter = buildServiceProvidersFilter(query);

  const [items, total] = await Promise.all([
    Provider.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Provider.countDocuments(filter),
  ]);

  return {
    items: await Promise.all(
      items.map((item: any) => mapServiceProviderItem(item)),
    ),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function getServiceProviderDetails(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(
      "Service provider id is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const provider = await Provider.findById(id).lean();

  if (!provider) {
    throw new AppError("Service provider not found", 404, ERRORS.NOT_FOUND);
  }

  return mapServiceProviderItem(provider);
}
