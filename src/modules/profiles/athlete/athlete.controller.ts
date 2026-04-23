import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as svc from "./athlete.service";

export async function me(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.getMyAthleteProfile(user.id);
  return sendSuccess(res, data, "Athlete profile fetched");
}

export async function updateMe(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = (req as any).validated?.body ?? req.body;
  const data = await svc.updateMyAthleteProfile(user.id, dto);
  return sendSuccess(res, data, "Athlete profile updated");
}

export async function linkedParent(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.getLinkedParentState(user.id);
  return sendSuccess(res, data, "Linked parent state fetched");
}

export async function rejectParent(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const { parentId } = (req as any).validated.body;
  const data = await svc.rejectParentRequest(user.id, parentId);
  return sendSuccess(res, data, "Parent request rejected");
}

export async function removeParent(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.removeLinkedParent(user.id);
  return sendSuccess(res, data, "Parent removed");
}

export async function requestLinkParent(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const { parentId } = (req as any).validated.body;
  const data = await svc.requestLinkParent(user.id, parentId);
  return sendSuccess(res, data, "Link request sent to parent");
}

export async function following(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const data = await svc.listFollowingPrograms(user.id, page, limit);
  return sendSuccess(res, data, "Following fetched");
}

export async function follow(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const programId = String(req.params.programId || "");
  const data = await svc.followProgram(user.id, programId);
  return sendSuccess(res, data, "Followed");
}

export async function unfollow(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const programId = String(req.params.programId || "");
  const data = await svc.unfollowProgram(user.id, programId);
  return sendSuccess(res, data, "Unfollowed");
}
