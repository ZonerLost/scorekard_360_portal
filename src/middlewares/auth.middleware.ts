import type { NextFunction, Request, Response } from "express";
import { ERRORS } from "../shared/constants/errors";
import { verifyAccessToken } from "../shared/utils/tokens";
import { AppError } from "./error.middleware";

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    return next(
      new AppError("Missing Authorization token", 401, ERRORS.UNAUTHORIZED),
    );
  }

  const token = header.substring("Bearer ".length);

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: String(payload.sub), email: payload.email, role: payload.role };
    return next();
  } catch {
    return next(new AppError("Invalid or expired token", 401, ERRORS.UNAUTHORIZED));
  }
}

export function attachUserIfPresent(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next();
  }

  const token = header.substring("Bearer ".length);

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: String(payload.sub), email: payload.email, role: payload.role };
  } catch {
    // Silent by design: this middleware should not block public endpoints.
  }

  return next();
}

export function getAuthenticatedUser(req: Request): Express.UserPayload {
  if (!req.user) {
    throw new AppError("Unauthorized", 401, ERRORS.UNAUTHORIZED);
  }

  return req.user;
}
