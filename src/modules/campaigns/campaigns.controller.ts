import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as campaignsService from "./campaigns.service";
import type {
  CampaignListQuery,
  CreateCampaignDTO,
  UpdateCampaignDTO,
} from "./campaigns.types";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const query = ((req as any).validated?.query || req.query) as CampaignListQuery;
    const data = await campaignsService.listCampaigns(user.id, query);
    return sendSuccess(res, data, "Campaigns fetched");
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await campaignsService.getCampaignById(
      user.id,
      String(req.params.id),
    );
    return sendSuccess(res, data, "Campaign fetched");
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateCampaignDTO;
    const data = await campaignsService.createCampaign(user.id, dto);
    return sendSuccess(res, data, "Campaign created", 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as UpdateCampaignDTO;
    const data = await campaignsService.updateCampaign(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Campaign updated");
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await campaignsService.deleteCampaign(
      user.id,
      String(req.params.id),
    );
    return sendSuccess(res, data, "Campaign deleted");
  } catch (err) {
    next(err);
  }
}

export async function trackClick(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await campaignsService.incrementCampaignClicks(
      String(req.params.id),
    );
    return sendSuccess(res, data, "Campaign click tracked");
  } catch (err) {
    next(err);
  }
}
