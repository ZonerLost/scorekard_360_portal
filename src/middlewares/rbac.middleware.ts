import type { NextFunction, Request, Response } from "express";
import type { Role } from "../shared/constants/roles";
import { sendError } from "../shared/utils/apiResponse";
import { ERRORS } from "../shared/constants/errors";

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return sendError(res, "Unauthorized", 401, ERRORS.UNAUTHORIZED);
    }
    if (!roles.includes(req.user.role)) {
      return sendError(res, "Forbidden", 403, ERRORS.FORBIDDEN);
    }
    return next();
  };
}
