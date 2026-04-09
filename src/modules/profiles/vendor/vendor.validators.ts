import { z } from "zod";

const s3KeySchema = z.string().trim().min(1);

export const vendorAboutSchema = z.object({
  body: z
    .object({
      companyName: z.string().trim().min(1).max(120).optional(),
      businessName: z.string().trim().min(1).max(120).optional(),
      email: z.string().trim().email().max(160).optional(),
      contactNumber: z.string().trim().min(1).max(30).optional(),
      description: z.string().trim().min(1).max(1200).optional(),
      bio: z.string().trim().min(1).max(1200).optional(),
      sport: z.string().trim().min(1).max(80).optional(),
      cityLocation: z.string().trim().min(1).max(120).optional(),
      phoneNumber: z.string().trim().min(1).max(30).optional(),
      category: z.string().trim().min(1).max(80).optional(),
      photoUrl: s3KeySchema.optional(),
      companyLogoKey: s3KeySchema.optional(),
      logoKey: s3KeySchema.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one vendor profile field is required",
      path: ["companyName"],
    }),
});

export const vendorDocumentSchema = z.object({
  body: z
    .object({
      documentUrl: s3KeySchema.optional(),
      documentUrls: z.array(s3KeySchema).max(10).optional(),
      documentKeys: z.array(s3KeySchema).max(10).optional(),
    })
    .superRefine((value, ctx) => {
      const documentKeys = [
        ...(value.documentUrls || []),
        ...(value.documentKeys || []),
        ...(value.documentUrl ? [value.documentUrl] : []),
      ].map((item) => item.trim());

      if (!documentKeys.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "At least one verification document is required",
          path: ["documentKeys"],
        });
      }
    }),
});
