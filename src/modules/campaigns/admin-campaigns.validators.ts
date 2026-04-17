import { z } from "zod";
import { CAMPAIGN_STATUSES } from "./campaigns.types";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const adminCampaignIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const adminListCampaignsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
    status: z.enum(CAMPAIGN_STATUSES).optional(),
    sport: z.string().trim().max(80).optional(),
    region: z.string().trim().max(80).optional(),
    vendorId: objectIdSchema.optional(),
  }),
});

export const adminCampaignReviewActionSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      notes: z.string().trim().max(500).optional(),
    })
    .optional()
    .default({}),
});
