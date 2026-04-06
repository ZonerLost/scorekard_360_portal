import type { Request, Response } from "express";
import { sendSuccess, sendError } from "../../shared/utils/apiResponse";
import { ERRORS } from "../../shared/constants/errors";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import * as usersService from "./users.service";
import type {
  ChangeMyPasswordDTO,
  UpdateMyProfileDTO,
} from "./users.types";

export async function me(req: Request, res: Response) {
  const userId = req.user?.id;
  if (!userId) return sendError(res, "Unauthorized", 401, ERRORS.UNAUTHORIZED);

  const u = await usersService.getMe(userId);
  if (!u) return sendError(res, "User not found", 404, ERRORS.NOT_FOUND);

  return sendSuccess(res, u, "OK");
}

export async function updateMe(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = (req as any).validated.body as UpdateMyProfileDTO;
  const data = await usersService.updateMe(user.id, dto);
  return sendSuccess(res, data, "Profile updated");
}

export async function changeMyPassword(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = (req as any).validated.body as ChangeMyPasswordDTO;
  const data = await usersService.changeMyPassword(user.id, dto);
  return sendSuccess(res, data, "Password changed");
}

export async function search(req: Request, res: Response) {
  const q = String(req.query.q || "");
  if (!q.trim()) return sendSuccess(res, [], "OK");

  const items = await usersService.searchAthletes(q, 10);
  return sendSuccess(res, items, "OK");
}
