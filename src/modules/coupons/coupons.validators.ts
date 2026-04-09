import { z } from "zod";

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const couponIdParamsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

export const listCouponsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().optional(),
    q: z.string().trim().optional(),
  }),
});

export const createCouponSchema = z.object({
  body: z.object({
    heading: z.string().trim().min(1).max(120),
    discountPercent: z.coerce.number().min(0).max(100),
    code: z.string().trim().min(3).max(40),
    pointsRequired: z.coerce.number().min(0),
    description: z.string().trim().max(300).optional(),
  }),
});

export const updateCouponSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      heading: z.string().trim().min(1).max(120).optional(),
      discountPercent: z.coerce.number().min(0).max(100).optional(),
      code: z.string().trim().min(3).max(40).optional(),
      pointsRequired: z.coerce.number().min(0).optional(),
      description: z.string().trim().max(300).optional(),
    })
    .refine((value) => Object.keys(value).length > 0, {
      message: "At least one coupon field is required",
      path: ["heading"],
    }),
});
