import { z } from "zod";

const s3KeySchema = z.string().trim().min(1);

export const organizationAboutSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      businessName: z.string().trim().min(1).max(120).optional(),
      fullName: z.string().trim().min(1).max(120).optional(),
      bio: z.string().trim().min(1).max(1200).optional(),
      description: z.string().trim().min(1).max(1200).optional(),
      cityLocation: z.string().trim().min(1).max(120).optional(),
      contactNumber: z.string().trim().min(1).max(30).optional(),
      phone: z.string().trim().min(1).max(30).optional(),
      category: z.string().trim().min(1).max(80).optional(),
      type: z.string().trim().min(1).max(80).optional(),
      photoUrl: s3KeySchema.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one organization profile field is required",
      path: ["name"],
    }),
});
