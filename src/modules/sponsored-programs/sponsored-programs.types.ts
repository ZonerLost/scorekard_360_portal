import mongoose from "mongoose";

export const SPONSORED_PROGRAM_STATUSES = [
  "pending",
  "sponsored",
  "rejected",
] as const;

export type SponsoredProgramStatus =
  (typeof SPONSORED_PROGRAM_STATUSES)[number];

export type SponsoredProgramsListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  status?: SponsoredProgramStatus;
  sport?: string;
};

export type SponsoredProgramsCatalogQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  sport?: string;
  ageGroup?: string;
};

export type CreateSponsoredProgramsDTO = {
  programIds: string[];
};

export type SponsoredProgramRecord = {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  programId: mongoose.Types.ObjectId;
  status: SponsoredProgramStatus;
  reviewNotes: string;
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewedAt: Date | null;
  requestedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
