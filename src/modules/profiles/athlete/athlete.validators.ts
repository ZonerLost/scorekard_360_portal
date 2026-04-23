import { z } from "zod";

export const athleteUpdateProfileSchema = z.object({
  body: z.object({
    fullName: z.string().min(1).optional(),
    bio: z.string().max(2000).nullable().optional(),
    gender: z.string().nullable().optional(),
    cityLocation: z.string().nullable().optional(),
    photoUrl: z.string().nullable().optional(), // S3 key
    dob: z.string().nullable().optional(), // "YYYY-MM-DD"
    sport: z.string().nullable().optional(),
    position: z.string().nullable().optional(),
    achievementsText: z.string().nullable().optional(),
  }),
});

export const athleteRejectParentSchema = z.object({
  body: z.object({
    parentId: z.string().trim().min(1),
  }),
});

export const athleteLinkParentRequestSchema = z.object({
  body: z.object({
    parentId: z.string().trim().min(1),
  }),
});
