import { z } from "zod";
import { passwordSchema } from "./passwordPolicy";

const s3KeySchema = z.string().trim().min(1);

const baseRegisterFields = {
  email: z.string().email(),
  password: passwordSchema,
};

const vendorRegisterBodySchema = z
  .object({
    role: z.literal("vendor"),
    email: z.string().email(),
    password: passwordSchema,
    registrationScope: z
      .string()
      .trim()
      .min(8)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    companyName: z.string().trim().min(1).max(120).optional(),
    businessName: z.string().trim().min(1).max(120).optional(),
    contactNumber: z.string().trim().min(1).max(30),
    description: z.string().trim().min(1).max(1200).optional(),
    bio: z.string().trim().min(1).max(1200).optional(),
    sport: z.string().trim().min(1).max(80),
    cityLocation: z.string().trim().min(1).max(120).optional(),
    photoUrl: s3KeySchema.optional(),
    companyLogoKey: s3KeySchema.optional(),
    logoKey: s3KeySchema.optional(),
    documentUrl: s3KeySchema.optional(),
    documentUrls: z.array(s3KeySchema).max(10).optional(),
    documentKeys: z.array(s3KeySchema).max(10).optional(),
  })
  .superRefine((value, ctx) => {
    const businessName = String(value.companyName || value.businessName || "").trim();
    const description = String(value.description || value.bio || "").trim();
    const documentKeys = [
      ...(value.documentUrls || []),
      ...(value.documentKeys || []),
      ...(value.documentUrl ? [value.documentUrl] : []),
    ].map((item) => item.trim());

    if (!businessName) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "companyName is required",
        path: ["companyName"],
      });
    }

    if (!description) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "description is required",
        path: ["description"],
      });
    }

    if (!documentKeys.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "At least one verification document is required",
        path: ["documentKeys"],
      });
    }
  });

export const registerSchema = z.object({
  body: z.discriminatedUnion("role", [
    z.object({ role: z.literal("parent"), ...baseRegisterFields }),
    z.object({ role: z.literal("athlete"), ...baseRegisterFields }),
    z.object({ role: z.literal("coach"), ...baseRegisterFields }),
    z.object({ role: z.literal("organization"), ...baseRegisterFields }),
    z.object({ role: z.literal("admin"), ...baseRegisterFields }),
    vendorRegisterBodySchema,
  ]),
});

export const signupUploadPresignSchema = z.object({
  body: z.object({
    role: z.literal("vendor").optional(),
    scope: z
      .string()
      .trim()
      .min(8)
      .max(80)
      .regex(/^[a-zA-Z0-9_-]+$/),
    fileName: z.string().trim().min(1).max(180),
    contentType: z.string().trim().min(1),
    folder: z.enum(["avatars", "documents"]),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    email: z.string().email(),
    code: z.string().min(4).max(8),
  }),
});

export const resendEmailCodeSchema = z.object({
  body: z.object({
    email: z.string().email(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

export const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().email(),
    code: z.string().min(4).max(8),
    newPassword: passwordSchema,
  }),
});

export const acceptInviteSchema = z.object({
  body: z
    .object({
      token: z.string().min(20),
      password: passwordSchema,
      confirmPassword: passwordSchema.optional(),
    })
    .refine(
      (value) =>
        !value.confirmPassword || value.confirmPassword === value.password,
      {
        message: "Passwords do not match",
        path: ["confirmPassword"],
      },
    ),
});
