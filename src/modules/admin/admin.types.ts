import type { ReviewModerationState } from "../reviews/reviews.types";
import type { Role } from "../../shared/constants/roles";

export type ChangeUserRoleDTO = {
  role: Role;
};

export type ModerationQueueQuery = {
  state?: ReviewModerationState;
  page?: number;
  limit?: number;
};
