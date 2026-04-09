import { z } from "zod";
import { passwordSchema } from "../../shared/validators/passwordPolicy";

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
      newPassword: passwordSchema,
      confirmPassword: passwordSchema.optional(),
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
