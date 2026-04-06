import { z } from "zod";
import { BLOG_STATUSES, FAQ_CATEGORIES } from "./content.types";

const FLAGGED_STATES = ["pending", "approved", "rejected", "flagged"] as const;
const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const nullableTextSchema = z.string().trim().min(1).nullable().optional();
const nullableUrlSchema = z.string().trim().url().nullable().optional();

const createBlogBodySchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(300),
    content: z.string().trim().min(1).max(20000),
    status: z.enum(BLOG_STATUSES).optional(),
    thumbnailKey: nullableTextSchema,
    thumbnailUrl: nullableUrlSchema,
  })
  .refine((value) => Boolean(value.thumbnailKey || value.thumbnailUrl), {
    message: "Thumbnail image is required",
    path: ["thumbnailKey"],
  });

const updateBlogBodySchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().min(1).max(300).optional(),
    content: z.string().trim().min(1).max(20000).optional(),
    status: z.enum(BLOG_STATUSES).optional(),
    thumbnailKey: nullableTextSchema,
    thumbnailUrl: nullableUrlSchema,
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one blog field is required",
    path: ["title"],
  });

const createFaqBodySchema = z.object({
  question: z.string().trim().min(1).max(240),
  answer: z.string().trim().min(1).max(10000),
  category: z.enum(FAQ_CATEGORIES),
});

const updateFaqBodySchema = z
  .object({
    question: z.string().trim().min(1).max(240).optional(),
    answer: z.string().trim().min(1).max(10000).optional(),
    category: z.enum(FAQ_CATEGORIES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one FAQ field is required",
    path: ["question"],
  });

const listQueryShape = {
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().optional(),
  q: z.string().trim().optional(),
};

export const blogIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listBlogsQuerySchema = z.object({
  query: z.object({
    ...listQueryShape,
    status: z.enum(BLOG_STATUSES).optional(),
  }),
});

export const createBlogSchema = z.object({
  body: createBlogBodySchema,
});

export const updateBlogSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: updateBlogBodySchema,
});

export const faqIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listFaqsQuerySchema = z.object({
  query: z.object({
    ...listQueryShape,
    category: z.enum(FAQ_CATEGORIES).optional(),
  }),
});

export const createFaqSchema = z.object({
  body: createFaqBodySchema,
});

export const updateFaqSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: updateFaqBodySchema,
});

export const flaggedIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listFlaggedQuerySchema = z.object({
  query: z.object({
    ...listQueryShape,
    state: z.enum(FLAGGED_STATES).optional(),
  }),
});

export const flaggedActionSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    reason: z.string().trim().max(500).optional(),
  }),
});
