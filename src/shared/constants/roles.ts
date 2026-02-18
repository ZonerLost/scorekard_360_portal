export const ROLES = [
  "parent",
  "athlete",
  "coach",
  "organization",
  "vendor",
  "admin",
] as const;

export type Role = (typeof ROLES)[number];

export const VERIFICATION_STATUS = [
  "none",
  "pending",
  "approved",
  "rejected",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUS)[number];

export const VISIBILITY = ["public", "private", "invite_only"] as const;
export type Visibility = (typeof VISIBILITY)[number];

export const LINK_STATUS = [
  "requested",
  "accepted",
  "rejected",
  "removed",
] as const;
export type LinkStatus = (typeof LINK_STATUS)[number];
