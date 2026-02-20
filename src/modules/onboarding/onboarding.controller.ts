import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type {
  AcceptParentDTO,
  AthleteAboutDTO,
  AthleteDobDTO,
  AthletePrivacyDTO,
  AthleteSportDTO,
  DocumentDTO,
  InviteAthleteDTO,
  ParentAboutDTO,
  ParentInterestsDTO,
  RequestLinkAthleteDTO,
} from "./onboarding.types";
import * as onboardingService from "./onboarding.service";

export async function parentAbout(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as ParentAboutDTO;
  const data = await onboardingService.updateParentAbout(user.id, dto);
  return sendSuccess(res, data, "Parent about saved");
}

export async function parentInterests(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as ParentInterestsDTO;
  const data = await onboardingService.updateParentInterests(user.id, dto);
  return sendSuccess(res, data, "Interests saved");
}

export async function parentRequestLinkAthlete(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as RequestLinkAthleteDTO;
  const data = await onboardingService.requestLinkAthlete(user.id, dto);
  return sendSuccess(res, data, "Request sent");
}

export async function athleteAcceptParent(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as AcceptParentDTO;
  const data = await onboardingService.acceptParentRequest(user.id, dto);
  return sendSuccess(res, data, "Parent linked");
}

export async function parentUploadDocument(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as DocumentDTO;
  const data = await onboardingService.submitParentDocument(user.id, dto);
  return sendSuccess(res, data, "Verification submitted");
}

export async function parentMe(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await onboardingService.getParentProfile(user.id);
  return sendSuccess(res, data, "Parent profile fetched");
}

export async function athleteAbout(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as AthleteAboutDTO;
  const data = await onboardingService.updateAthleteAbout(user.id, dto);
  return sendSuccess(res, data, "Athlete about saved");
}

export async function athleteDob(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as AthleteDobDTO;
  const data = await onboardingService.updateAthleteDob(user.id, dto);
  return sendSuccess(res, data, "DOB saved");
}

export async function athleteSport(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as AthleteSportDTO;
  const data = await onboardingService.updateAthleteSport(user.id, dto);
  return sendSuccess(res, data, "Sport saved");
}

export async function athletePrivacy(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as AthletePrivacyDTO;
  const data = await onboardingService.updateAthletePrivacy(user.id, dto);
  return sendSuccess(res, data, "Privacy saved");
}

export async function athleteUploadDocument(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as DocumentDTO;
  const data = await onboardingService.submitAthleteDocument(user.id, dto);
  return sendSuccess(res, data, "Verification submitted");
}

export async function athleteMe(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await onboardingService.getAthleteProfile(user.id);
  return sendSuccess(res, data, "Athlete profile fetched");
}

export async function inviteAthlete(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const dto = req.body as InviteAthleteDTO;
  const data = await onboardingService.inviteAthlete(user.id, dto);
  return sendSuccess(res, data, "Invitation created");
}
