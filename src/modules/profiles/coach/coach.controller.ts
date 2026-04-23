import type { Request, Response, NextFunction } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as svc from "./coach.service";

export async function coachMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.getCoachProfile(user.id);
    return sendSuccess(res, data, "Coach profile fetched");
  } catch (e) {
    next(e);
  }
}

export async function updateAbout(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.updateCoachAbout(user.id, req.body);
    return sendSuccess(res, data, "Coach profile updated");
  } catch (e) {
    next(e);
  }
}

export async function myPrograms(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.listMyPrograms(user.id);
    return sendSuccess(res, data, "Coach programs fetched");
  } catch (e) {
    next(e);
  }
}

export async function updateSports(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.updateCoachSports(user.id, req.body);
    return sendSuccess(res, data, "Coach sports updated");
  } catch (e) {
    next(e);
  }
}