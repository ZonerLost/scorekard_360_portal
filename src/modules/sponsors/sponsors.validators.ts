import { z } from "zod";
import { SPONSOR_STATUSES } from "./sponsors.types";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

const sponsorContactSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().max(30).optional(),
});

const nullableKeySchema = z.string().trim().min(1).nullable().optional();

export const sponsorIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listSponsorsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
    status: z.enum(SPONSOR_STATUSES).optional(),
    programId: objectIdSchema.optional(),
  }),
});

export const createSponsorSchema = z.object({
  body: z.object({
    campaignName: z.string().trim().min(1).max(120),
    subtitle: z.string().trim().max(160).optional(),
    campaignLink: z.string().trim().url(),
    programId: objectIdSchema,
    contact: sponsorContactSchema,
    category: z.string().trim().max(80).optional(),
    region: z.string().trim().max(80).optional(),
    logoKey: nullableKeySchema,
    sponsorImageKey: nullableKeySchema,
    bannerKey: nullableKeySchema,
    bannerImageKey: nullableKeySchema,
    status: z.enum(SPONSOR_STATUSES).optional(),
  }),
});

export const updateSponsorSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      campaignName: z.string().trim().min(1).max(120).optional(),
      subtitle: z.string().trim().max(160).optional(),
      campaignLink: z.string().trim().url().optional(),
      programId: objectIdSchema.optional(),
      contact: sponsorContactSchema.partial().optional(),
      category: z.string().trim().max(80).optional(),
      region: z.string().trim().max(80).optional(),
      logoKey: nullableKeySchema,
      sponsorImageKey: nullableKeySchema,
      bannerKey: nullableKeySchema,
      bannerImageKey: nullableKeySchema,
      status: z.enum(SPONSOR_STATUSES).optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one sponsor field is required",
      path: ["campaignName"],
    }),
});

export const sponsorReviewActionSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    notes: z.string().trim().max(500).optional(),
  }),
});
