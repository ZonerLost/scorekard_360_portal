import type { ReviewModerationState } from "../reviews/reviews.types";
import type { Role } from "../../shared/constants/roles";

export type ChangeUserRoleDTO = {
  role: Role;
};

export type AdminUserStatus = "active" | "inactive";
export type AdminUserDocumentStatus = "approved" | "rejected" | "pending";

export type AdminUsersQuery = {
  page?: number;
  limit?: number;
  q?: string;
  role?: Role;
  status?: AdminUserStatus;
  document?: AdminUserDocumentStatus;
};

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
