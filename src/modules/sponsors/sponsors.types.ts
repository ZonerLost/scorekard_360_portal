export const SPONSOR_STATUSES = ["pending", "active", "inactive"] as const;

export type SponsorStatus = (typeof SPONSOR_STATUSES)[number];

export type SponsorContactDTO = {
  name: string;
  email?: string;
  phone?: string;
};

export type SponsorListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  status?: SponsorStatus;
  programId?: string;
};

export type CreateSponsorDTO = {
  campaignName: string;
  subtitle?: string;
  campaignLink: string;
  programId: string;
  contact: SponsorContactDTO;
  category?: string;
  region?: string;
  logoKey?: string | null;
  sponsorImageKey?: string | null;
  bannerKey?: string | null;
  bannerImageKey?: string | null;
  status?: SponsorStatus;
};

export type UpdateSponsorDTO = Partial<CreateSponsorDTO>;

export type SponsorReviewActionDTO = {
  notes?: string;
};
