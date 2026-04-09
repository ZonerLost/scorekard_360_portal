import mongoose from "mongoose";

export const CAMPAIGN_STATUSES = ["pending", "active", "rejected"] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export type CampaignListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  status?: CampaignStatus;
  sport?: string;
  region?: string;
};

export type CreateCampaignDTO = {
  heading: string;
  link: string;
  sport: string;
  region: string;
  bannerKey?: string;
  bannerImageKey?: string;
};

export type UpdateCampaignDTO = Partial<CreateCampaignDTO>;

export type CampaignRecord = {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  heading: string;
  link: string;
  sport: string;
  region: string;
  bannerKey: string | null;
  status: CampaignStatus;
  clicks: number;
  reviewNotes: string;
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewedAt: Date | null;
  lastSubmittedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
