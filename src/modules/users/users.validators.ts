import { z } from "zod";

export const updateMeSchema = z.object({
  body: z
    .object({
      firstName: z.string().trim().min(1).max(50).optional(),
      lastName: z.string().trim().min(1).max(50).optional(),
    })
    .refine(
      (value) => value.firstName !== undefined || value.lastName !== undefined,
      {
        message: "At least one profile field is required",
        path: ["firstName"],
      },
    ),
});

export const changeMyPasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8),
      confirmPassword: z.string().min(8).optional(),
    })
    .refine(
      (value) =>
        !value.confirmPassword || value.confirmPassword === value.newPassword,
      {
        message: "Passwords do not match",
        path: ["confirmPassword"],
      },
    ),
});
