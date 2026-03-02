import { z } from "zod";
import { ROLES } from "../constants/roles";

export const registerSchema = z.object({
  body: z.object({
    role: z.enum(ROLES),
    email: z.string().email(),
    password: z.string().min(8),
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
    newPassword: z.string().min(8),
  }),
});

export const acceptInviteSchema = z.object({
  body: z
    .object({
      token: z.string().min(20),
      password: z.string().min(8),
      confirmPassword: z.string().min(8).optional(),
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
