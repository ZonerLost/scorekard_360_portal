import { z } from "zod";
import { CAMPAIGN_STATUSES } from "./campaigns.types";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const campaignKeySchema = z.string().trim().min(1).max(500);

export const campaignIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listCampaignsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
    status: z.enum(CAMPAIGN_STATUSES).optional(),
    sport: z.string().trim().max(80).optional(),
    region: z.string().trim().max(80).optional(),
  }),
});

export const createCampaignSchema = z.object({
  body: z.object({
    heading: z.string().trim().min(1).max(120),
    link: z.string().trim().url(),
    sport: z.string().trim().min(1).max(80),
    region: z.string().trim().min(1).max(80),
    bannerKey: campaignKeySchema.optional(),
    bannerImageKey: campaignKeySchema.optional(),
  }),
});

export const updateCampaignSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      heading: z.string().trim().min(1).max(120).optional(),
      link: z.string().trim().url().optional(),
      sport: z.string().trim().min(1).max(80).optional(),
      region: z.string().trim().min(1).max(80).optional(),
      bannerKey: campaignKeySchema.optional(),
      bannerImageKey: campaignKeySchema.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one campaign field is required",
      path: ["heading"],
    }),
});
