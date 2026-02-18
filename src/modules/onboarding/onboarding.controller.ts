import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type {
  AthleteAboutPayload,
  AthleteDobPayload,
  AthletePrivacyPayload,
  AthleteSportPayload,
  ParentAboutPayload,
} from "./onboarding.types";
import * as service from "./onboarding.service";

type ParentInterestsPayload = {
  interests?: string[];
};

type ParentLinkAthletePayload = {
  athleteId: string;
};

type AthleteAcceptParentPayload = {
  parentId: string;
};

type DocumentPayload = {
  documentUrl: string;
};

type InviteAthletePayload = {
  email: string;
};

export async function parentAbout(
  req: Request<Record<string, never>, unknown, ParentAboutPayload>,
  res: Response,
) {
  const data = await service.parentAbout(req.user!.id, req.body);
  return sendSuccess(res, data, "Parent about saved");
}

export async function parentInterests(
  req: Request<Record<string, never>, unknown, ParentInterestsPayload>,
  res: Response,
) {
  const interests = Array.isArray(req.body.interests) ? req.body.interests : [];
  const data = await service.parentInterests(req.user!.id, interests);
  return sendSuccess(res, data, "Interests saved");
}

export async function parentRequestLinkAthlete(
  req: Request<Record<string, never>, unknown, ParentLinkAthletePayload>,
  res: Response,
) {
  const { athleteId } = req.body;
  const data = await service.parentRequestLinkAthlete(req.user!.id, athleteId);
  return sendSuccess(res, data, "Request sent");
}

export async function athleteAcceptParent(
  req: Request<Record<string, never>, unknown, AthleteAcceptParentPayload>,
  res: Response,
) {
  const { parentId } = req.body;
  const data = await service.athleteAcceptParentRequest(req.user!.id, parentId);
  return sendSuccess(res, data, "Parent linked");
}

export async function parentUploadDocument(
  req: Request<Record<string, never>, unknown, DocumentPayload>,
  res: Response,
) {
  const { documentUrl } = req.body;
  const data = await service.parentUploadDocument(req.user!.id, documentUrl);
  return sendSuccess(res, data, "Verification submitted");
}

export async function parentMe(req: Request, res: Response) {
  const data = await service.parentMe(req.user!.id);
  return sendSuccess(res, data, "Parent profile fetched");
}

export async function athleteAbout(
  req: Request<Record<string, never>, unknown, AthleteAboutPayload>,
  res: Response,
) {
  const data = await service.athleteAbout(req.user!.id, req.body);
  return sendSuccess(res, data, "Athlete about saved");
}

export async function athleteDob(
  req: Request<Record<string, never>, unknown, AthleteDobPayload>,
  res: Response,
) {
  const { dob } = req.body;
  const data = await service.athleteDob(req.user!.id, dob);
  return sendSuccess(res, data, "DOB saved");
}

export async function athleteSport(
  req: Request<Record<string, never>, unknown, AthleteSportPayload>,
  res: Response,
) {
  const { sport, position } = req.body;
  const data = await service.athleteSport(req.user!.id, sport, position);
  return sendSuccess(res, data, "Sport saved");
}

export async function athletePrivacy(
  req: Request<Record<string, never>, unknown, AthletePrivacyPayload>,
  res: Response,
) {
  const data = await service.athletePrivacy(req.user!.id, req.body);
  return sendSuccess(res, data, "Privacy saved");
}

export async function athleteUploadDocument(
  req: Request<Record<string, never>, unknown, DocumentPayload>,
  res: Response,
) {
  const { documentUrl } = req.body;
  const data = await service.athleteUploadDocument(req.user!.id, documentUrl);
  return sendSuccess(res, data, "Verification submitted");
}

export async function athleteMe(req: Request, res: Response) {
  const data = await service.athleteMe(req.user!.id);
  return sendSuccess(res, data, "Athlete profile fetched");
}

export async function inviteAthlete(
  req: Request<Record<string, never>, unknown, InviteAthletePayload>,
  res: Response,
) {
  const { email } = req.body;
  const data = await service.inviteAthlete(req.user!.id, email);
  return sendSuccess(res, data, "Invitation created");
}
