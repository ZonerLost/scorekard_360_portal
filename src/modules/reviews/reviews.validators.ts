import { z } from "zod";

export const objectIdString = z.string().trim().min(1);

const mediaItemSchema = z
  .object({
    type: z.enum(["photo", "video"]),
    url: z.string().trim().min(1).optional(),
    key: z.string().trim().min(1).optional(),
  })
  .refine((value) => Boolean(value.url || value.key), {
    message: "Each media item must include url or key",
  });

const ratingsSchema = z
  .record(z.string().trim().min(1), z.coerce.number().min(0).max(5))
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one rating is required",
  });

export const createReviewSchema = z
  .object({
    body: z.object({
      programId: objectIdString.optional(),
      targetType: z.enum(["program", "provider"]).optional(),
      targetId: objectIdString.optional(),
      ratings: ratingsSchema,
      text: z.string().trim().min(100),
      media: z.array(mediaItemSchema).optional().default([]),
      athleteId: objectIdString.nullable().optional(),
      anonymous: z.boolean().optional(),
      commentsEnabled: z.boolean().optional(),
    }),
  })
  .superRefine((value, ctx) => {
    const body = value.body;
    if (body.programId || (body.targetType && body.targetId)) {
      return;
    }

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "programId or (targetType + targetId) is required",
      path: ["body", "programId"],
    });
  });

export const updateReviewSchema = z.object({
  params: z.object({ id: objectIdString }),
  body: z.object({
    ratings: ratingsSchema.optional(),
    text: z.string().trim().min(100).optional(),
    media: z.array(mediaItemSchema).optional(),
    athleteId: objectIdString.nullable().optional(),
    anonymous: z.boolean().optional(),
    commentsEnabled: z.boolean().optional(),
  }),
});

export const reviewIdParamsSchema = z.object({
  params: z.object({ id: objectIdString }),
});

export const programReviewsQuerySchema = z.object({
  params: z.object({ programId: objectIdString }),
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    sort: z.enum(["top", "new"]).optional(),
    sortBy: z.enum(["topRated", "newest", "mostHelpful"]).optional(),
    state: z.enum(["pending", "approved", "rejected", "flagged"]).optional(),
  }),
});

export const providerReviewsQuerySchema = z.object({
  params: z.object({ providerId: objectIdString }),
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    sort: z.enum(["top", "new"]).optional(),
    sortBy: z.enum(["topRated", "newest", "mostHelpful"]).optional(),
    state: z.enum(["pending", "approved", "rejected", "flagged"]).optional(),
  }),
});

export const coachResponseSchema = z.object({
  params: z.object({ id: objectIdString }),
  body: z.object({
    text: z.string().trim().min(10),
  }),
});

export const reviewQueueQuerySchema = z.object({
  query: z.object({
    state: z.enum(["pending", "approved", "rejected", "flagged"]).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
  }),
});

export const moderationReasonSchema = z.object({
  params: z.object({ id: objectIdString }),
  body: z
    .object({
      reason: z.string().trim().max(500).optional(),
    })
    .default({}),
});

export const legacyModerateSchema = z.object({
  params: z.object({ id: objectIdString }),
  body: z.object({
    status: z.enum(["approved", "rejected", "flagged"]),
    reason: z.string().trim().max(500).optional(),
  }),
});
