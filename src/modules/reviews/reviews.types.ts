export type ReviewTargetType = "program" | "provider";

export type ReviewModerationState =
  | "pending"
  | "approved"
  | "rejected"
  | "flagged";

export type ReviewCategoryKey =
  | "costValue"
  | "coaching"
  | "playerDevelopment"
  | "training"
  | "competitionLevel"
  | "communicationOrganization"
  | "facility"
  | "uniformsGear"
  | "safety"
  | "scheduling"
  | "teamCulture"
  | "parentInvolvement"
  | "injuryPrevention"
  | "valueForMoney"
  | "overallExperience"
  | "sportsmanship"
  | "inclusiveness";

export type ReviewCategoryRatings = Partial<Record<ReviewCategoryKey, number>>;

export type ReviewMediaDTO = {
  type: "photo" | "video";
  url?: string;
  key?: string;
};

export type CreateReviewDTO = {
  programId?: string;
  targetType?: ReviewTargetType;
  targetId?: string;
  ratings: ReviewCategoryRatings;
  text: string;
  media?: ReviewMediaDTO[];
  athleteId?: string | null;
  anonymous?: boolean;
  commentsEnabled?: boolean;
};

export type UpdateReviewDTO = Partial<Omit<CreateReviewDTO, "programId">> & {
  ratings?: ReviewCategoryRatings;
};

export type ProgramReviewListQuery = {
  page?: number;
  limit?: number;
  sort?: "top" | "new";
  sortBy?: "topRated" | "newest" | "mostHelpful";
  state?: ReviewModerationState;
};

export type ReviewQueueQuery = {
  state?: ReviewModerationState;
  page?: number;
  limit?: number;
};

export type CoachResponseDTO = {
  text: string;
};
