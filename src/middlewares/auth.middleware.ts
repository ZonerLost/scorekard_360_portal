import type { NextFunction, Request, Response } from "express";
import { sendError } from "../shared/utils/apiResponse";
import { ERRORS } from "../shared/constants/errors";
import { verifyAccessToken } from "../shared/utils/tokens";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    return sendError(res, "Missing Authorization token", 401, ERRORS.UNAUTHORIZED);
  }

  const token = header.substring("Bearer ".length);

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    return next();
  } catch (err: any) {
    return sendError(res, "Invalid or expired token", 401, ERRORS.UNAUTHORIZED);
  }
}
