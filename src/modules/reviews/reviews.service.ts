import mongoose from "mongoose";
import type { Role } from "../../shared/constants/roles";
import { AppError } from "../../middlewares/error.middleware";
import {
  createNotification,
  createNotificationForAdmins,
} from "../notifications/notifications.service";
import { resolveMediaUrl } from "../../shared/utils/mediaUrl";
import Review from "./review.model";
import type {
  CoachResponseDTO,
  CreateReviewDTO,
  ProgramReviewListQuery,
  ReviewCategoryRatings,
  ReviewModerationState,
  ReviewQueueQuery,
  ReviewTargetType,
  UpdateReviewDTO,
} from "./reviews.types";
import {
  computeOverallRating,
  enforceMinText,
  normalizeRatings,
  parseModerationState,
  parsePaging,
  parseProgramSort,
} from "./reviews.utils";

function toObjectId(value: string, fieldName: string) {
  if (!mongoose.isValidObjectId(value)) {
    throw new AppError(`${fieldName} is invalid`, 422, "VALIDATION_ERROR");
  }

  return new mongoose.Types.ObjectId(value);
}

function normalizeCreateTarget(dto: CreateReviewDTO): {
  targetType: ReviewTargetType;
  targetId: mongoose.Types.ObjectId;
  programId: mongoose.Types.ObjectId | null;
} {
  if (dto.programId) {
    const id = toObjectId(dto.programId, "programId");
    return {
      targetType: "program",
      targetId: id,
      programId: id,
    };
  }

  const targetType = (dto.targetType || "").trim() as ReviewTargetType;
  if (!targetType || !["program", "provider"].includes(targetType)) {
    throw new AppError(
      "targetType must be program or provider",
      422,
      "VALIDATION_ERROR",
    );
  }

  if (!dto.targetId) {
    throw new AppError("targetId is required", 422, "VALIDATION_ERROR");
  }

  const targetId = toObjectId(dto.targetId, "targetId");
  return {
    targetType,
    targetId,
    programId: targetType === "program" ? targetId : null,
  };
}

function normalizeUpdateTarget(
  targetType: ReviewTargetType,
  targetId: mongoose.Types.ObjectId,
) {
  return {
    targetType,
    targetId,
    programId: targetType === "program" ? targetId : null,
  };
}

function normalizeMedia(
  media: Array<{ type: "photo" | "video"; url?: string; key?: string }> = [],
) {
  return (media || []).map((item) => {
    const url = String(item.url || "").trim();
    const key = String(item.key || "").trim();
    const resolved = url || (key ? resolveMediaUrl(key) || key : "");

    if (!resolved) {
      throw new AppError(
        "Each media item must include a valid url or key",
        422,
        "VALIDATION_ERROR",
      );
    }

    return {
      type: item.type,
      url: resolved,
    };
  });
}

function mapReviewPublic(review: any) {
  const moderationState = review.moderation?.state || "pending";

  return {
    id: String(review._id),
    programId: review.programId ? String(review.programId) : null,
    targetType: review.targetType,
    targetId: String(review.targetId),

    ratings: (review.ratings || {}) as Record<string, number>,
    overallRating: review.overallRating || review.overall || 0,

    text: review.text,
    media: (review.media || []).map((item: any) => ({
      type: item.type,
      url: item.url,
    })),

    anonymous: !!review.anonymous,
    commentsEnabled: !!review.commentsEnabled,

    author: review.anonymous
      ? { id: null, role: null, name: "Anonymous user" }
      : {
          id: review.authorUserId?._id
            ? String(review.authorUserId._id)
            : String(review.authorUserId),
          role: review.authorRole,
          name: review.authorUserId?.displayName || review.authorUserId?.email || "",
        },

    athleteId: review.athleteId ? String(review.athleteId) : null,

    coachResponse: review.coachResponse
      ? {
          text: review.coachResponse.text,
          respondedBy: review.coachResponse.respondedBy
            ? String(review.coachResponse.respondedBy)
            : null,
          respondedAt: review.coachResponse.respondedAt,
          updatedAt: review.coachResponse.updatedAt,
        }
      : null,

    moderation: {
      state: moderationState,
      reason: review.moderation?.reason || "",
      reviewedBy: review.moderation?.reviewedBy
        ? String(review.moderation.reviewedBy)
        : null,
      reviewedAt: review.moderation?.reviewedAt || null,
    },

    // Backward-compatible alias
    status: moderationState,

    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

async function recalculateProgramAggregates(programId: mongoose.Types.ObjectId) {
  const rows = await Review.aggregate([
    {
      $match: {
        programId,
        deletedAt: null,
        "moderation.state": "approved",
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalReviews: { $sum: 1 },
              overallAvg: { $avg: "$overallRating" },
            },
          },
        ],
        categories: [
          {
            $project: {
              ratingsArray: { $objectToArray: "$ratings" },
            },
          },
          { $unwind: "$ratingsArray" },
          {
            $group: {
              _id: "$ratingsArray.k",
              avg: { $avg: "$ratingsArray.v" },
            },
          },
        ],
      },
    },
  ]);

  const result = rows[0] || { summary: [], categories: [] };
  const summary = result.summary?.[0] || { totalReviews: 0, overallAvg: 0 };

  const categoryAverages = (result.categories || []).reduce(
    (acc: Record<string, number>, row: { _id: string; avg: number }) => {
      acc[row._id] = Math.round((row.avg || 0) * 10) / 10;
      return acc;
    },
    {},
  );

  const overallAvg = Math.round((summary.overallAvg || 0) * 10) / 10;
  const totalReviews = summary.totalReviews || 0;

  const Program = (await import("../programs/program.model")).default as any;
  await Program.updateOne(
    { _id: programId },
    {
      $set: {
        ratingAvg: overallAvg,
        ratingCount: totalReviews,
        ratingAgg: {
          overallAvg,
          totalReviews,
          categoryAverages,
        },
        lastActivityAt: new Date(),
      },
    },
  );
}

async function recalculateProviderAggregates(providerId: mongoose.Types.ObjectId) {
  const rows = await Review.aggregate([
    {
      $match: {
        targetType: "provider",
        targetId: providerId,
        deletedAt: null,
        "moderation.state": "approved",
      },
    },
    {
      $group: {
        _id: null,
        totalReviews: { $sum: 1 },
        overallAvg: { $avg: "$overallRating" },
      },
    },
  ]);

  const summary = rows[0] || { totalReviews: 0, overallAvg: 0 };

  const Provider = (await import("../providers/provider.model")).default as any;
  await Provider.updateOne(
    { _id: providerId },
    {
      $set: {
        ratingAvg: Math.round((summary.overallAvg || 0) * 10) / 10,
        ratingCount: summary.totalReviews || 0,
        lastActivityAt: new Date(),
      },
    },
  );
}

async function recalculateTargetAggregates(
  targetType: ReviewTargetType,
  targetId: mongoose.Types.ObjectId,
) {
  if (targetType === "program") {
    await recalculateProgramAggregates(targetId);
    return;
  }

  await recalculateProviderAggregates(targetId);
}

async function ensureTargetOwnershipForCoach(
  review: any,
  userId: string,
  userRole: Role,
) {
  if (userRole === "admin") return;

  if (!["coach", "organization", "vendor"].includes(userRole)) {
    throw new AppError("Not allowed", 403, "FORBIDDEN");
  }

  if (review.targetType === "program") {
    const Program = (await import("../programs/program.model")).default as any;
    const program = await Program.findById(review.targetId).select("ownerId").lean();
    if (!program || String(program.ownerId) !== String(userId)) {
      throw new AppError("Not allowed to respond to this review", 403, "FORBIDDEN");
    }
    return;
  }

  const Provider = (await import("../providers/provider.model")).default as any;
  const provider = await Provider.findById(review.targetId).select("ownerId").lean();
  if (!provider || String(provider.ownerId) !== String(userId)) {
    throw new AppError("Not allowed to respond to this review", 403, "FORBIDDEN");
  }
}

function parseListSortSort(q: ProgramReviewListQuery): Record<string, 1 | -1> {
  const sort = parseProgramSort(q);
  if (sort === "top") return { overallRating: -1, createdAt: -1 };
  return { createdAt: -1 };
}

export async function createReview(
  authorUserId: string,
  authorRole: Role,
  dto: CreateReviewDTO,
) {
  if (!["parent", "athlete"].includes(authorRole)) {
    throw new AppError("Only parent/athlete can submit reviews", 403, "FORBIDDEN");
  }

  const target = normalizeCreateTarget(dto);

  if (target.programId) {
    const existing = await Review.findOne({
      authorUserId: toObjectId(authorUserId, "authorUserId"),
      programId: target.programId,
      deletedAt: null,
    }).lean();

    if (existing) {
      throw new AppError(
        "You already submitted a review for this program",
        409,
        "CONFLICT",
      );
    }
  }

  const ratings = normalizeRatings(dto.ratings);
  const text = enforceMinText(dto.text);
  const overallRating = computeOverallRating(ratings);
  const media = normalizeMedia(dto.media || []);

  const doc = await Review.create({
    targetType: target.targetType,
    targetId: target.targetId,
    programId: target.programId,

    authorUserId: toObjectId(authorUserId, "authorUserId"),
    authorRole,

    athleteId: dto.athleteId ? toObjectId(dto.athleteId, "athleteId") : null,

    ratings,
    overallRating,
    overall: overallRating,

    text,
    media,

    anonymous: !!dto.anonymous,
    commentsEnabled: dto.commentsEnabled === false ? false : true,

    moderation: { state: "pending" },
  });

  createNotificationForAdmins({
    type: "review_submitted",
    title: "New review requires moderation",
    message: `A new ${target.targetType} review has been submitted and is pending moderation.`,
    entityType: "review",
    entityId: String(doc._id),
    meta: {
      targetType: target.targetType,
      targetId: String(target.targetId),
      authorRole,
    },
  }).catch(() => null);

  return doc;
}

export async function updateReview(
  authorUserId: string,
  reviewId: string,
  dto: UpdateReviewDTO,
  isAdmin = false,
) {
  const review: any = await Review.findOne({ _id: reviewId, deletedAt: null });
  if (!review) throw new AppError("Review not found", 404, "NOT_FOUND");

  if (!isAdmin && String(review.authorUserId) !== String(authorUserId)) {
    throw new AppError("Not allowed", 403, "FORBIDDEN");
  }

  const currentState = review.moderation?.state || "pending";
  if (!isAdmin && currentState !== "pending") {
    throw new AppError(
      "Review is locked after moderation",
      409,
      "REVIEW_LOCKED",
    );
  }

  const wasApproved = currentState === "approved";

  if (dto.text !== undefined) review.text = enforceMinText(dto.text);
  if (dto.anonymous !== undefined) review.anonymous = !!dto.anonymous;
  if (dto.commentsEnabled !== undefined) {
    review.commentsEnabled = !!dto.commentsEnabled;
  }
  if (dto.athleteId !== undefined) {
    review.athleteId = dto.athleteId
      ? toObjectId(dto.athleteId, "athleteId")
      : null;
  }

  if (dto.media !== undefined) {
    review.media = normalizeMedia(dto.media || []);
  }

  if (dto.ratings !== undefined) {
    const ratings = normalizeRatings(dto.ratings);
    const overallRating = computeOverallRating(ratings);
    review.ratings = ratings;
    review.overallRating = overallRating;
    review.overall = overallRating;
  }

  if (!isAdmin) {
    review.moderation = {
      state: "pending",
      reason: "",
      reviewedBy: null,
      reviewedAt: null,
    };
  }

  await review.save();

  if (wasApproved) {
    const target = normalizeUpdateTarget(review.targetType, review.targetId);
    await recalculateTargetAggregates(target.targetType, target.targetId);
  }

  return review;
}

export async function deleteReview(
  authorUserId: string,
  reviewId: string,
  isAdmin = false,
) {
  const review: any = await Review.findOne({ _id: reviewId, deletedAt: null });
  if (!review) throw new AppError("Review not found", 404, "NOT_FOUND");

  if (!isAdmin && String(review.authorUserId) !== String(authorUserId)) {
    throw new AppError("Not allowed", 403, "FORBIDDEN");
  }

  const currentState = review.moderation?.state || "pending";
  if (!isAdmin && currentState !== "pending") {
    throw new AppError(
      "Review is locked after moderation",
      409,
      "REVIEW_LOCKED",
    );
  }

  const wasApproved = currentState === "approved";

  review.deletedAt = new Date();
  await review.save();

  if (wasApproved) {
    const target = normalizeUpdateTarget(review.targetType, review.targetId);
    await recalculateTargetAggregates(target.targetType, target.targetId);
  }

  return { deleted: true, id: String(review._id) };
}

export async function listProgramReviews(
  programId: string,
  query: ProgramReviewListQuery,
  isAdmin = false,
) {
  const { page, limit, skip } = parsePaging(query);
  const sort = parseListSortSort(query);

  const filter: any = {
    programId: toObjectId(programId, "programId"),
    deletedAt: null,
  };

  if (isAdmin) {
    const state = parseModerationState(query.state);
    if (state) filter["moderation.state"] = state;
    else filter["moderation.state"] = "approved";
  } else {
    filter["moderation.state"] = "approved";
  }

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate("authorUserId", "displayName email")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: items.map(mapReviewPublic),
  };
}

export async function listProviderReviews(
  providerId: string,
  query: ProgramReviewListQuery,
  isAdmin = false,
) {
  const { page, limit, skip } = parsePaging(query);
  const sort = parseListSortSort(query);

  const filter: any = {
    targetType: "provider",
    targetId: toObjectId(providerId, "providerId"),
    deletedAt: null,
  };

  if (isAdmin) {
    const state = parseModerationState(query.state);
    if (state) filter["moderation.state"] = state;
    else filter["moderation.state"] = "approved";
  } else {
    filter["moderation.state"] = "approved";
  }

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate("authorUserId", "displayName email")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: items.map(mapReviewPublic),
  };
}

export async function listModerationQueue(query: ReviewQueueQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter: any = {
    deletedAt: null,
  };

  const state = parseModerationState(query.state);
  if (state) filter["moderation.state"] = state;
  else filter["moderation.state"] = { $in: ["pending", "flagged"] };

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate("authorUserId", "displayName email role")
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: items.map(mapReviewPublic),
  };
}

export async function setReviewModerationState(
  adminUserId: string,
  reviewId: string,
  state: ReviewModerationState,
  reason = "",
) {
  const review: any = await Review.findOne({ _id: reviewId, deletedAt: null });
  if (!review) throw new AppError("Review not found", 404, "NOT_FOUND");

  const prevState = review.moderation?.state || "pending";
  review.moderation = {
    state,
    reason: String(reason || "").trim(),
    reviewedBy: toObjectId(adminUserId, "adminUserId"),
    reviewedAt: new Date(),
  };

  await review.save();

  if (prevState !== state && (prevState === "approved" || state === "approved")) {
    const target = normalizeUpdateTarget(review.targetType, review.targetId);
    await recalculateTargetAggregates(target.targetType, target.targetId);
  }

  createNotification({
    userId: String(review.authorUserId),
    type: "review_moderated",
    title: "Your review has been moderated",
    message: `Your review has been ${state}.`,
    entityType: "review",
    entityId: String(review._id),
    meta: { state, reason: String(reason || "") },
  }).catch(() => null);

  if (state === "flagged") {
    createNotificationForAdmins(
      {
        type: "content_reported",
        title: "Flagged content requires review",
        message: "A review has been flagged and requires admin follow-up.",
        entityType: "review",
        entityId: String(review._id),
        meta: {
          state,
          reason: String(reason || ""),
        },
      },
      { excludeUserIds: [adminUserId] },
    ).catch(() => null);
  }

  return review;
}

export async function createCoachResponse(
  userId: string,
  userRole: Role,
  reviewId: string,
  dto: CoachResponseDTO,
) {
  const review: any = await Review.findOne({ _id: reviewId, deletedAt: null });
  if (!review) throw new AppError("Review not found", 404, "NOT_FOUND");

  await ensureTargetOwnershipForCoach(review, userId, userRole);

  if (review.coachResponse) {
    throw new AppError("Coach response already exists", 409, "CONFLICT");
  }

  const text = String(dto.text || "").trim();
  if (text.length < 10) {
    throw new AppError("Response is too short", 422, "VALIDATION_ERROR");
  }

  review.coachResponse = {
    text,
    respondedBy: toObjectId(userId, "userId"),
    respondedAt: new Date(),
    updatedAt: new Date(),
  };

  await review.save();

  createNotification({
    userId: String(review.authorUserId),
    type: "review_response",
    title: "Response to your review",
    message: "The program owner has responded to your review.",
    entityType: "review",
    entityId: String(review._id),
  }).catch(() => null);

  return review;
}

export async function updateCoachResponse(
  userId: string,
  userRole: Role,
  reviewId: string,
  dto: CoachResponseDTO,
) {
  const review: any = await Review.findOne({ _id: reviewId, deletedAt: null });
  if (!review) throw new AppError("Review not found", 404, "NOT_FOUND");

  await ensureTargetOwnershipForCoach(review, userId, userRole);

  if (!review.coachResponse) {
    throw new AppError("Coach response not found", 404, "NOT_FOUND");
  }

  const text = String(dto.text || "").trim();
  if (text.length < 10) {
    throw new AppError("Response is too short", 422, "VALIDATION_ERROR");
  }

  review.coachResponse.text = text;
  review.coachResponse.updatedAt = new Date();

  await review.save();
  return review;
}
