import type { Response } from "express";
import type { ApiError, ApiSuccess } from "../types/api";
import type { ErrorCode } from "../constants/errors";

export function sendSuccess<T>(
  res: Response,
  data?: T,
  message = "OK",
  statusCode = 200
) {
  const body: ApiSuccess<T> = { status: "success", message, data };
  return res.status(statusCode).json(body);
}

export function sendError(
  res: Response,
  message: string,
  statusCode = 400,
  code?: ErrorCode,
  details?: unknown
) {
  const body: ApiError = { status: "error", message, code, details };
  return res.status(statusCode).json(body);
}
