import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as adminCampaignsService from "./admin-campaigns.service";
import type { CampaignListQuery } from "./campaigns.types";

type AdminListQuery = CampaignListQuery & { vendorId?: string };

type ReviewActionDTO = { notes?: string };

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = ((req as any).validated?.query || req.query) as AdminListQuery;
    const data = await adminCampaignsService.listCampaignsForAdmin(query);
    return sendSuccess(res, data, "Campaigns fetched");
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await adminCampaignsService.getCampaignForAdmin(
      String(req.params.id),
    );
    return sendSuccess(res, data, "Campaign fetched");
  } catch (err) {
    next(err);
  }
}

export async function approve(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body || {}) as ReviewActionDTO;
    const data = await adminCampaignsService.approveCampaign(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Campaign approved");
  } catch (err) {
    next(err);
  }
}

export async function reject(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body || {}) as ReviewActionDTO;
    const data = await adminCampaignsService.rejectCampaign(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Campaign rejected");
  } catch (err) {
    next(err);
  }
}
