import { z } from "zod";

export const objectIdString = z.string().trim().min(1);

export const aboutBodySchema = z.object({
  fullName: z.string().trim().min(1),
  gender: z.string().trim().min(1).optional(),
  cityLocation: z.string().trim().min(1).optional(),
  photoUrl: z.string().trim().min(1).optional(),
});

export const aboutSchema = z.object({
  body: aboutBodySchema,
});

export const documentSchema = z.object({
  body: z.object({
    documentUrl: z.string().trim().min(1),
  }),
});

export const parentInterestsSchema = z.object({
  body: z.object({
    interests: z.array(z.string().trim().min(1)).default([]),
  }),
});

export const parentRequestLinkAthleteSchema = z.object({
  body: z.object({
    athleteId: objectIdString,
  }),
});

export const athleteAcceptParentSchema = z.object({
  body: z.object({
    parentId: objectIdString,
  }),
});

export const athleteDobSchema = z.object({
  body: z.object({
    dob: z.string().trim().min(1),
  }),
});

export const athleteSportSchema = z.object({
  body: z.object({
    sport: z.string().trim().min(1),
    position: z.string().trim().min(1).optional(),
  }),
});

export const privacyVisibilityEnum = z.enum(["public", "private", "invite_only"]);

export const athletePrivacySchema = z.object({
  body: z.object({
    location: privacyVisibilityEnum.optional(),
    positions: privacyVisibilityEnum.optional(),
    achievements: privacyVisibilityEnum.optional(),
    badges: privacyVisibilityEnum.optional(),
    following: privacyVisibilityEnum.optional(),
    reviews: privacyVisibilityEnum.optional(),
  }),
});

export const inviteAthleteSchema = z.object({
  body: z.object({
    email: z.string().email(),
  }),
});
