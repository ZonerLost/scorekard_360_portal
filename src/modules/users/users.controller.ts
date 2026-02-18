import type { Request, Response } from "express";
import { sendSuccess, sendError } from "../../shared/utils/apiResponse";
import { ERRORS } from "../../shared/constants/errors";
import * as usersService from "./users.service";

export async function me(req: Request, res: Response) {
  const userId = req.user?.id;
  if (!userId) return sendError(res, "Unauthorized", 401, ERRORS.UNAUTHORIZED);

  const u = await usersService.getMe(userId);
  if (!u) return sendError(res, "User not found", 404, ERRORS.NOT_FOUND);

  return sendSuccess(res, u, "OK");
}

export async function search(req: Request, res: Response) {
  const q = String(req.query.q || "");
  if (!q.trim()) return sendSuccess(res, [], "OK");

  const items = await usersService.searchAthletes(q, 10);
  return sendSuccess(res, items, "OK");
}
