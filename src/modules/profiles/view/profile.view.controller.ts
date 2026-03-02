import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as service from "./profile.view.service";

export async function getUserProfile(req: Request, res: Response) {
  const viewer = getAuthenticatedUser(req);
  const { id } = (req as any).validated.params;
  const data = await service.getUserProfileForViewer(String(id), viewer);
  return sendSuccess(res, data, "Profile fetched");
}

