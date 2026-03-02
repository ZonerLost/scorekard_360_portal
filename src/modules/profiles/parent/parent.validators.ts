import { z } from "zod";

const privacyVisibilityEnum = z.enum(["public", "private", "invite_only"]);

export const parentUpdateProfileSchema = z.object({
  body: z.object({
    fullName: z.string().min(1).optional(),
    bio: z.string().max(2000).nullable().optional(),
    gender: z.string().nullable().optional(),
    cityLocation: z.string().nullable().optional(),
    photoUrl: z.string().nullable().optional(), // S3 key
    sportInterests: z.array(z.string()).optional(),
  }),
});

export const parentSearchAthletesSchema = z.object({
  query: z.object({
    q: z.string().optional(),
  }),
});

export const parentUpdateLinkedAthleteProfileSchema = z.object({
  body: z.object({
    fullName: z.string().min(1).optional(),
    bio: z.string().max(2000).nullable().optional(),
    gender: z.string().nullable().optional(),
    cityLocation: z.string().nullable().optional(),
    photoUrl: z.string().nullable().optional(),
    dob: z.string().nullable().optional(),
    sport: z.string().nullable().optional(),
    position: z.string().nullable().optional(),
    achievementsText: z.string().nullable().optional(),
  }),
});

export const parentUpdateLinkedAthletePrivacySchema = z.object({
  body: z.object({
    location: privacyVisibilityEnum.optional(),
    positions: privacyVisibilityEnum.optional(),
    achievements: privacyVisibilityEnum.optional(),
    badges: privacyVisibilityEnum.optional(),
    following: privacyVisibilityEnum.optional(),
    reviews: privacyVisibilityEnum.optional(),
  }),
});
