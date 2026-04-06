import type { ReviewModerationState } from "../reviews/reviews.types";

export const BLOG_STATUSES = ["active", "inactive"] as const;
export type BlogStatus = (typeof BLOG_STATUSES)[number];

export const FAQ_CATEGORIES = [
  "Programs",
  "Coach",
  "Parent",
  "Athlete",
] as const;
export type FaqCategory = (typeof FAQ_CATEGORIES)[number];

export type BlogListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  status?: BlogStatus;
};

export type CreateBlogDTO = {
  title: string;
  description: string;
  content: string;
  status?: BlogStatus;
  thumbnailKey?: string | null;
  thumbnailUrl?: string | null;
};

export type UpdateBlogDTO = Partial<CreateBlogDTO>;

export type FaqListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  category?: FaqCategory;
};

export type CreateFaqDTO = {
  question: string;
  answer: string;
  category: FaqCategory;
};

export type UpdateFaqDTO = Partial<CreateFaqDTO>;

export type FlaggedListQuery = {
  page?: number | string;
  limit?: number | string;
  q?: string;
  state?: ReviewModerationState;
};

