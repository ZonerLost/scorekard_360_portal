import { z } from "zod";
import { SPONSORED_PROGRAM_STATUSES } from "./sponsored-programs.types";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const sponsoredProgramIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listSponsoredProgramsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
    status: z.enum(SPONSORED_PROGRAM_STATUSES).optional(),
    sport: z.string().trim().max(80).optional(),
  }),
});

export const sponsoredProgramsCatalogQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
    sport: z.string().trim().max(80).optional(),
    ageGroup: z.string().trim().max(80).optional(),
  }),
});

export const createSponsoredProgramsSchema = z.object({
  body: z.object({
    programIds: z.array(objectIdSchema).min(1).max(20),
  }),
});
