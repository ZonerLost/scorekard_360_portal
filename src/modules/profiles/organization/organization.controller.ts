import type { Request, Response, NextFunction } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as svc from "./organization.service";

export async function organizationMe(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.getOrganizationProfile(user.id);
    return sendSuccess(res, data, "Organization profile fetched");
  } catch (e) {
    next(e);
  }
}

export async function updateAbout(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const body = (req as any).validated?.body || req.body;
    const data = await svc.updateOrganizationAbout(user.id, body);
    return sendSuccess(res, data, "Organization profile updated");
  } catch (e) {
    next(e);
  }
}
