import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as svc from "./parent.service";

export async function me(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.getMyParentProfile(user.id);
  return sendSuccess(res, data, "Parent profile fetched");
}

export async function updateMe(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = (req as any).validated?.body ?? req.body;
  const data = await svc.updateMyParentProfile(user.id, dto);
  return sendSuccess(res, data, "Parent profile updated");
}

export async function linkedAthletes(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.listLinkedAthletes(user.id);
  return sendSuccess(res, data, "Linked athletes fetched");
}

export async function searchAthletes(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const q = String(req.query.q || "");
  const data = await svc.searchAthletes(user.id, q);
  return sendSuccess(res, data, "Athletes fetched");
}

export async function removeAthlete(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const athleteId = String(req.params.athleteId || "");
  const data = await svc.removeLinkedAthlete(user.id, athleteId);
  return sendSuccess(res, data, "Athlete removed");
}

export async function updateLinkedAthlete(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const athleteId = String(req.params.athleteId || "");
  const dto = (req as any).validated.body;
  const data = await svc.updateLinkedAthleteProfile(user.id, athleteId, dto);
  return sendSuccess(res, data, "Linked athlete updated");
}

export async function updateLinkedAthletePrivacy(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const athleteId = String(req.params.athleteId || "");
  const dto = (req as any).validated.body;
  const data = await svc.updateLinkedAthletePrivacy(user.id, athleteId, dto);
  return sendSuccess(res, data, "Privacy updated");
}

export async function listLinkRequests(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await svc.listPendingAthleteRequests(user.id);
  return sendSuccess(res, data, "Link requests fetched");
}

export async function acceptLinkRequest(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const athleteId = String(req.params.athleteId || "");
  const data = await svc.acceptAthleteRequest(user.id, athleteId);
  return sendSuccess(res, data, "Athlete link request accepted");
}

export async function rejectLinkRequest(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const athleteId = String(req.params.athleteId || "");
  const data = await svc.rejectAthleteRequest(user.id, athleteId);
  return sendSuccess(res, data, "Athlete link request rejected");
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
