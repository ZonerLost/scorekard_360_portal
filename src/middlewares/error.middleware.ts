import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";
import { sendError } from "../shared/utils/apiResponse";
import { ERRORS } from "../shared/constants/errors";

export class AppError extends Error {
  statusCode: number;
  code?: string;
  details?: unknown;

  constructor(message: string, statusCode = 400, code?: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function errorMiddleware(err: any, req: Request, res: Response, _next: NextFunction) {
  const statusCode = err?.statusCode || 500;

  logger.error(
    { err, path: req.path, method: req.method },
    "Unhandled error"
  );

  return sendError(
    res,
    err?.message || "Internal Server Error",
    statusCode,
    (err?.code as any) || ERRORS.INTERNAL_ERROR,
    err?.details
  );
}
