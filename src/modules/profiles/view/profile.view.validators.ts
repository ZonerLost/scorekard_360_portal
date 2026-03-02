import { z } from "zod";

export const viewUserProfileSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1),
  }),
});

