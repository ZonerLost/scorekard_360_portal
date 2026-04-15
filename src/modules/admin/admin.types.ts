import type { ReviewModerationState } from "../reviews/reviews.types";
import type { Role } from "../../shared/constants/roles";

export type ChangeUserRoleDTO = {
  role: Role;
};

export type AdminDashboardQuery = {
  year?: number;
  topLimit?: number;
  activeLimit?: number;
};

export type AdminUserStatus = "active" | "inactive";
export type AdminUserDocumentStatus = "approved" | "rejected" | "pending" | "none";

export type AdminUsersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  role?: Role;
  status?: AdminUserStatus;
  document?: AdminUserDocumentStatus;
};

export type AdminDocumentsVerifyTab = "users" | "programOwner" | "coach" | "vendor";

export type AdminDocumentsVerifyQuery = {
  tab?: AdminDocumentsVerifyTab;
  page?: number;
  limit?: number;
  q?: string;
  status?: AdminUserDocumentStatus;
};

export type UpdateAdminDocumentVerificationDTO = {
  status: Extract<AdminUserDocumentStatus, "approved" | "rejected">;
  notes?: string;
};

export type AdminTaxonomyKind = "sport" | "ageGroup";

export type AdminSportsCategoriesSearchQuery = {
  q?: string;
};

export type CreateAdminSportDTO = {
  name: string;
  icon: string;
  description: string;
  isActive?: boolean;
};

export type UpdateAdminSportDTO = Partial<CreateAdminSportDTO>;

export type CreateAdminAgeGroupDTO = {
  label: string;
  isActive?: boolean;
};

export type UpdateAdminAgeGroupDTO = Partial<CreateAdminAgeGroupDTO>;

export type AdminProgramOwnersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: AdminUserStatus;
  document?: AdminUserDocumentStatus;
};

export type AdminCoachesQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: AdminUserStatus;
  document?: AdminUserDocumentStatus;
};

export type AdminProgramReviewsQuery = {
  page?: number;
  limit?: number;
  state?: ReviewModerationState;
  sortBy?: "newest" | "top";
};

export type ModerationQueueQuery = {
  state?: ReviewModerationState;
  page?: number;
  limit?: number;
};

export type AdminServiceProvidersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  status?: "active" | "inactive";
};
