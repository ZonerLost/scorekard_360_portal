import Review from "../reviews/review.model";
import * as reviewsService from "../reviews/reviews.service";
import { UserModel } from "../users/user.model";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import type { FlaggedListQuery } from "./content.types";
import {
  escapeRegex,
  mapFlaggedReview,
  normalizeText,
  parsePaging,
  toObjectId,
} from "./content.utils";

const authorLookupFields =
  "email role displayName avatarUrl firstName lastName parent.fullName parent.photoUrl athlete.fullName athlete.photoUrl coach.fullName coach.photoUrl organization.name organization.photoUrl vendor.businessName vendor.photoUrl";

function buildFlaggedBaseFilter(query: FlaggedListQuery) {
  const filter: any = { deletedAt: null };
  const state = normalizeText(query.state).toLowerCase();

  if (state) {
    filter["moderation.state"] = state;
  } else {
    filter["moderation.state"] = { $in: ["pending", "flagged", "approved"] };
  }

  return filter;
}

function buildFlaggedSearchStage(q: string) {
  const normalized = normalizeText(q);
  if (!normalized) return null;

  const rx = new RegExp(escapeRegex(normalized), "i");
  return {
    $match: {
      $or: [
        { text: rx },
        { authorRole: rx },
        { "authorUser.email": rx },
        { "authorUser.displayName": rx },
        { "authorUser.firstName": rx },
        { "authorUser.lastName": rx },
        { "authorUser.parent.fullName": rx },
        { "authorUser.athlete.fullName": rx },
        { "authorUser.coach.fullName": rx },
        { "authorUser.organization.name": rx },
        { "authorUser.vendor.businessName": rx },
      ],
    },
  };
}

function buildFlaggedListPipeline(query: FlaggedListQuery) {
  const pipeline: any[] = [
    { $match: buildFlaggedBaseFilter(query) },
    {
      $lookup: {
        from: UserModel.collection.name,
        localField: "authorUserId",
        foreignField: "_id",
        as: "authorUser",
      },
    },
    {
      $unwind: {
        path: "$authorUser",
        preserveNullAndEmptyArrays: true,
      },
    },
  ];

  const searchStage = buildFlaggedSearchStage(String(query.q || ""));
  if (searchStage) {
    pipeline.push(searchStage);
  }

  return pipeline;
}

export async function listFlaggedContent(query: FlaggedListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const basePipeline = buildFlaggedListPipeline(query);

  const [items, countRows] = await Promise.all([
    Review.aggregate([
      ...basePipeline,
      { $sort: { updatedAt: -1, createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
    ]),
    Review.aggregate([...basePipeline, { $count: "total" }]),
  ]);

  const total = Number(countRows[0]?.total || 0);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: await Promise.all(items.map((item: any) => mapFlaggedReview(item))),
  };
}

export async function getFlaggedContentById(reviewId: string) {
  const review: any = await Review.findOne({
    _id: toObjectId(reviewId, "id"),
    deletedAt: null,
  })
    .populate("authorUserId", authorLookupFields)
    .lean();

  if (!review) {
    throw new AppError("Flagged content not found", 404, ERRORS.NOT_FOUND);
  }

  const mapped = await mapFlaggedReview(review);
  const author = review.authorUserId || null;

  return {
    ...mapped,
    authorEmail: author?.email || "",
    moderationReason: review.moderation?.reason || "",
  };
}

export async function approveFlaggedContent(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  await reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "approved",
    reason,
  );

  return getFlaggedContentById(reviewId);
}

export async function escalateFlaggedContent(
  adminUserId: string,
  reviewId: string,
  reason?: string,
) {
  await reviewsService.setReviewModerationState(
    adminUserId,
    reviewId,
    "flagged",
    reason,
  );

  return getFlaggedContentById(reviewId);
}

export async function removeFlaggedContent(adminUserId: string, reviewId: string) {
  return reviewsService.deleteReview(adminUserId, reviewId, true);
}
