import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as adminService from "./admin.service";
import type {
  AdminCoachesQuery,
  AdminDashboardQuery,
  AdminDocumentsVerifyQuery,
  AdminSportsCategoriesSearchQuery,
  AdminProgramOwnersQuery,
  AdminProgramReviewsQuery,
  AdminServiceProvidersQuery,
  AdminUsersQuery,
  ChangeUserRoleDTO,
  CreateAdminAgeGroupDTO,
  CreateAdminSportDTO,
  ModerationQueueQuery,
  UpdateAdminAgeGroupDTO,
  UpdateAdminDocumentVerificationDTO,
  UpdateAdminSportDTO,
} from "./admin.types";
import { ROLES } from "../../shared/constants/roles";

function parsePositiveNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return undefined;
  }

  return parsed;
}

function parseDashboardYear(value: unknown): number | undefined {
  const parsed = parsePositiveNumber(value);
  if (!parsed) return undefined;
  if (parsed < 2000 || parsed > 2100) {
    return undefined;
  }
  return Math.trunc(parsed);
}

function parseDashboardQuery(req: Request): AdminDashboardQuery {
  const parseDashboardLimit = (value: unknown) => {
    const parsed = parsePositiveNumber(value);
    if (!parsed) return undefined;
    return Math.min(20, Math.max(1, Math.trunc(parsed)));
  };

  return {
    year: parseDashboardYear(req.query.year),
    topLimit: parseDashboardLimit(req.query.topLimit),
    activeLimit: parseDashboardLimit(req.query.activeLimit),
  };
}

function parseUsersQuery(req: Request): AdminUsersQuery {
  const roleRaw = String(req.query.role || "")
    .trim()
    .toLowerCase();
  const statusRaw = String(req.query.status || "")
    .trim()
    .toLowerCase();
  const documentRaw = String(req.query.document || "")
    .trim()
    .toLowerCase();
  const q = String(req.query.q || "").trim();

  const role = ROLES.includes(roleRaw as (typeof ROLES)[number])
    ? (roleRaw as AdminUsersQuery["role"])
    : undefined;

  const status = (["active", "inactive"] as const).includes(
    statusRaw as AdminUsersQuery["status"],
  )
    ? (statusRaw as AdminUsersQuery["status"])
    : undefined;

  const document = (["approved", "rejected", "pending", "none"] as const).includes(
    documentRaw as AdminUsersQuery["document"],
  )
    ? (documentRaw as AdminUsersQuery["document"])
    : undefined;

  return {
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
    q: q || undefined,
    role,
    status,
    document,
  };
}

function parseProgramOwnersQuery(req: Request): AdminProgramOwnersQuery {
  const statusRaw = String(req.query.status || "")
    .trim()
    .toLowerCase();
  const documentRaw = String(req.query.document || "")
    .trim()
    .toLowerCase();
  const q = String(req.query.q || "").trim();

  const status = (["active", "inactive"] as const).includes(
    statusRaw as AdminProgramOwnersQuery["status"],
  )
    ? (statusRaw as AdminProgramOwnersQuery["status"])
    : undefined;

  const document = (["approved", "rejected", "pending", "none"] as const).includes(
    documentRaw as AdminProgramOwnersQuery["document"],
  )
    ? (documentRaw as AdminProgramOwnersQuery["document"])
    : undefined;

  return {
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
    q: q || undefined,
    status,
    document,
  };
}

function parseCoachesQuery(req: Request): AdminCoachesQuery {
  const statusRaw = String(req.query.status || "")
    .trim()
    .toLowerCase();
  const documentRaw = String(req.query.document || "")
    .trim()
    .toLowerCase();
  const q = String(req.query.q || "").trim();

  const status = (["active", "inactive"] as const).includes(
    statusRaw as AdminCoachesQuery["status"],
  )
    ? (statusRaw as AdminCoachesQuery["status"])
    : undefined;

  const document = (["approved", "rejected", "pending", "none"] as const).includes(
    documentRaw as AdminCoachesQuery["document"],
  )
    ? (documentRaw as AdminCoachesQuery["document"])
    : undefined;

  return {
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
    q: q || undefined,
    status,
    document,
  };
}

function parseProgramReviewsQuery(req: Request): AdminProgramReviewsQuery {
  const stateRaw = String(req.query.state || "")
    .trim()
    .toLowerCase();
  const sortByRaw = String(req.query.sortBy || "")
    .trim()
    .toLowerCase();

  const state = (
    ["pending", "approved", "rejected", "flagged"] as const
  ).includes(stateRaw as AdminProgramReviewsQuery["state"])
    ? (stateRaw as AdminProgramReviewsQuery["state"])
    : undefined;

  const sortBy = (["newest", "top"] as const).includes(
    sortByRaw as AdminProgramReviewsQuery["sortBy"],
  )
    ? (sortByRaw as AdminProgramReviewsQuery["sortBy"])
    : undefined;

  return {
    state,
    sortBy,
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
  };
}

function parseDocumentsVerifyTab(
  value: unknown,
): AdminDocumentsVerifyQuery["tab"] {
  const normalized = String(value || "")
    .trim()
    .toLowerCase();

  if (normalized === "programowner" || normalized === "program-owner") {
    return "programOwner";
  }

  if (normalized === "coach") {
    return "coach";
  }

  if (normalized === "vendor") {
    return "vendor";
  }

  return "users";
}

function parseDocumentsVerifyQuery(req: Request): AdminDocumentsVerifyQuery {
  const statusRaw = String(req.query.status || "")
    .trim()
    .toLowerCase();
  const q = String(req.query.q || "").trim();

  const status = (["approved", "rejected", "pending", "none"] as const).includes(
    statusRaw as AdminDocumentsVerifyQuery["status"],
  )
    ? (statusRaw as AdminDocumentsVerifyQuery["status"])
    : undefined;

  return {
    tab: parseDocumentsVerifyTab(req.query.tab),
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
    q: q || undefined,
    status,
  };
}

function parseModerationQueueQuery(req: Request): ModerationQueueQuery {
  const stateRaw = String(req.query.state || "")
    .trim()
    .toLowerCase();
  const state = (
    ["pending", "approved", "rejected", "flagged"] as const
  ).includes(stateRaw as ModerationQueueQuery["state"])
    ? (stateRaw as ModerationQueueQuery["state"])
    : undefined;

  return {
    state,
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
  };
}

function parseSportsCategoriesQuery(
  req: Request,
): AdminSportsCategoriesSearchQuery {
  const q = String(req.query.q || "").trim();
  return { q: q || undefined };
}

export async function bootstrap(req: Request, res: Response) {
  const { secret, email, password } = req.body;
  const data = await adminService.bootstrapAdmin(secret, email, password);
  return sendSuccess(res, data, "Admin created");
}

export async function getDashboard(req: Request, res: Response) {
  const query = parseDashboardQuery(req);
  const data = await adminService.getDashboard(query);
  return sendSuccess(res, data, "Dashboard fetched");
}

export async function listUsers(req: Request, res: Response) {
  const query = parseUsersQuery(req);
  const data = await adminService.listUsers(query);
  return sendSuccess(res, data, "OK");
}

export async function getUser(req: Request, res: Response) {
  const data = await adminService.getUserDetails(String(req.params.id));
  return sendSuccess(res, data, "OK");
}

export async function listProgramOwners(req: Request, res: Response) {
  const query = parseProgramOwnersQuery(req);
  const data = await adminService.listProgramOwners(query);
  return sendSuccess(res, data, "OK");
}

export async function getProgramOwner(req: Request, res: Response) {
  const data = await adminService.getProgramOwnerDetails(String(req.params.id));
  return sendSuccess(res, data, "OK");
}

export async function listCoaches(req: Request, res: Response) {
  const query = parseCoachesQuery(req);
  const data = await adminService.listCoaches(query);
  return sendSuccess(res, data, "OK");
}

export async function getCoach(req: Request, res: Response) {
  const data = await adminService.getCoachDetails(String(req.params.id));
  return sendSuccess(res, data, "OK");
}

export async function getProgram(req: Request, res: Response) {
  const data = await adminService.getAdminProgramDetails(String(req.params.id));
  return sendSuccess(res, data, "OK");
}

export async function listDocumentsVerify(req: Request, res: Response) {
  const query = parseDocumentsVerifyQuery(req);
  const data = await adminService.listDocumentsVerify(query);
  return sendSuccess(res, data, "Document verification list fetched");
}

export async function getDocumentVerify(req: Request, res: Response) {
  const data = await adminService.getDocumentVerifyDetails(
    String(req.params.id),
  );
  return sendSuccess(res, data, "Document verification details fetched");
}

export async function updateDocumentVerify(req: Request, res: Response) {
  const dto = req.body as Partial<UpdateAdminDocumentVerificationDTO>;
  const data = await adminService.updateDocumentVerifyStatus(
    String(req.params.id),
    String(dto.status || ""),
    dto.notes,
  );
  return sendSuccess(res, data, "Document verification updated");
}

export async function listSportsCategories(req: Request, res: Response) {
  const query = parseSportsCategoriesQuery(req);
  const data = await adminService.listSportsCategories(query);
  return sendSuccess(res, data, "Sports fetched");
}

export async function createSportCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as CreateAdminSportDTO;
  const data = await adminService.createSportCategory(user.id, dto);
  return sendSuccess(res, data, "Sport created", 201);
}

export async function updateSportCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as UpdateAdminSportDTO;
  const data = await adminService.updateSportCategory(
    user.id,
    String(req.params.id),
    dto,
  );
  return sendSuccess(res, data, "Sport updated");
}

export async function deleteSportCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await adminService.deleteSportCategory(
    user.id,
    String(req.params.id),
  );
  return sendSuccess(res, data, "Sport deleted");
}

export async function listAgeGroupsCategories(req: Request, res: Response) {
  const query = parseSportsCategoriesQuery(req);
  const data = await adminService.listAgeGroupsCategories(query);
  return sendSuccess(res, data, "Age groups fetched");
}

export async function createAgeGroupCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as CreateAdminAgeGroupDTO;
  const data = await adminService.createAgeGroupCategory(user.id, dto);
  return sendSuccess(res, data, "Age group created", 201);
}

export async function updateAgeGroupCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as UpdateAdminAgeGroupDTO;
  const data = await adminService.updateAgeGroupCategory(
    user.id,
    String(req.params.id),
    dto,
  );
  return sendSuccess(res, data, "Age group updated");
}

export async function deleteAgeGroupCategory(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await adminService.deleteAgeGroupCategory(
    user.id,
    String(req.params.id),
  );
  return sendSuccess(res, data, "Age group deleted");
}

export async function listProgramReviews(req: Request, res: Response) {
  const query = parseProgramReviewsQuery(req);
  const data = await adminService.listAdminProgramReviews(
    String(req.params.id),
    query,
  );
  return sendSuccess(res, data, "OK");
}

export async function suspend(req: Request, res: Response) {
  const data = await adminService.suspendUser(
    String(req.params.id),
    req.body.reason,
  );
  return sendSuccess(res, data, "User suspended");
}

export async function unsuspend(req: Request, res: Response) {
  const data = await adminService.unsuspendUser(String(req.params.id));
  return sendSuccess(res, data, "User unsuspended");
}

export async function changeRole(req: Request, res: Response) {
  const dto = req.body as ChangeUserRoleDTO;
  const data = await adminService.changeUserRole(
    String(req.params.id),
    String(dto.role || ""),
  );
  return sendSuccess(res, data, "User role updated");
}

export async function verifyParent(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await adminService.verifyParent(
    String(req.params.id),
    status,
    notes,
  );
  return sendSuccess(res, data, "Parent verification updated");
}

export async function verifyAthlete(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await adminService.verifyAthlete(
    String(req.params.id),
    status,
    notes,
  );
  return sendSuccess(res, data, "Athlete verification updated");
}

export async function verifyOrganization(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await adminService.verifyOrganization(
    String(req.params.id),
    status,
    notes,
  );
  return sendSuccess(res, data, "Program owner verification updated");
}

export async function verifyCoach(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await adminService.verifyCoach(
    String(req.params.id),
    status,
    notes,
  );
  return sendSuccess(res, data, "Coach verification updated");
}

export async function verifyVendor(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await adminService.verifyVendor(
    String(req.params.id),
    status,
    notes,
  );
  return sendSuccess(res, data, "Vendor verification updated");
}

export async function moderationQueue(req: Request, res: Response) {
  const query = parseModerationQueueQuery(req);
  const data = await adminService.listReviewModerationQueue(query);
  return sendSuccess(res, data, "Moderation queue fetched");
}

async function moderationAction(
  req: Request,
  res: Response,
  state: "approved" | "rejected" | "flagged",
  message: string,
) {
  const user = getAuthenticatedUser(req);
  const reason = String(req.body?.reason || "").trim();
  const reviewId = String(req.params.id);

  const doc =
    state === "approved"
      ? await adminService.approveReview(user.id, reviewId, reason)
      : state === "rejected"
        ? await adminService.rejectReview(user.id, reviewId, reason)
        : await adminService.flagReview(user.id, reviewId, reason);

  return sendSuccess(
    res,
    {
      id: String(doc._id),
      state: doc.moderation?.state || state,
    },
    message,
  );
}

export function approveReview(req: Request, res: Response) {
  return moderationAction(req, res, "approved", "Review approved");
}

export function rejectReview(req: Request, res: Response) {
  return moderationAction(req, res, "rejected", "Review rejected");
}

export function flagReview(req: Request, res: Response) {
  return moderationAction(req, res, "flagged", "Review flagged");
}

export async function createReviewResponse(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await adminService.createAdminReviewResponse(
    user.id,
    String(req.params.id),
    req.body,
  );
  return sendSuccess(res, data, "Review response added");
}

export async function updateReviewResponse(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await adminService.updateAdminReviewResponse(
    user.id,
    String(req.params.id),
    req.body,
  );
  return sendSuccess(res, data, "Review response updated");
}

function parseServiceProvidersQuery(req: Request): AdminServiceProvidersQuery {
  const statusRaw = String(req.query.status || "")
    .trim()
    .toLowerCase();
  const q = String(req.query.q || "").trim();

  const status = (["active", "inactive"] as const).includes(
    statusRaw as AdminServiceProvidersQuery["status"],
  )
    ? (statusRaw as AdminServiceProvidersQuery["status"])
    : undefined;

  return {
    page: parsePositiveNumber(req.query.page),
    limit: parsePositiveNumber(req.query.limit),
    q: q || undefined,
    status,
  };
}

export async function listServiceProviders(req: Request, res: Response) {
  const query = parseServiceProvidersQuery(req);
  const data = await adminService.listServiceProviders(query);
  return sendSuccess(res, data, "OK");
}

export async function getServiceProvider(req: Request, res: Response) {
  const data = await adminService.getServiceProviderDetails(
    String(req.params.id),
  );
  return sendSuccess(res, data, "OK");
}
