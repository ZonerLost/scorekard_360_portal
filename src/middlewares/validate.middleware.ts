import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { sendError } from "../shared/utils/apiResponse";
import { ERRORS } from "../shared/constants/errors";

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      return sendError(res, "Validation failed", 422, ERRORS.VALIDATION_ERROR, result.error.flatten());
    }

    // optionally attach parsed
    (req as any).validated = result.data;
    return next();
  };
}
