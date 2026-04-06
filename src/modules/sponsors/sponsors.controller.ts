import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as sponsorsService from "./sponsors.service";
import type {
  CreateSponsorDTO,
  SponsorListQuery,
  SponsorReviewActionDTO,
  UpdateSponsorDTO,
} from "./sponsors.types";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = ((req as any).validated?.query || req.query) as SponsorListQuery;
    const data = await sponsorsService.listSponsors(query);
    return sendSuccess(res, data, "Sponsors fetched");
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await sponsorsService.getSponsorById(String(req.params.id));
    return sendSuccess(res, data, "Sponsor fetched");
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateSponsorDTO;
    const data = await sponsorsService.createSponsor(user.id, dto);
    return sendSuccess(res, data, "Sponsor created", 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as UpdateSponsorDTO;
    const data = await sponsorsService.updateSponsor(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Sponsor updated");
  } catch (err) {
    next(err);
  }
}

export async function approve(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as SponsorReviewActionDTO;
    const data = await sponsorsService.approveSponsor(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Sponsor approved");
  } catch (err) {
    next(err);
  }
}

export async function reject(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as SponsorReviewActionDTO;
    const data = await sponsorsService.rejectSponsor(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Sponsor rejected");
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await sponsorsService.deleteSponsor(
      user.id,
      String(req.params.id),
    );
    return sendSuccess(res, data, "Sponsor deleted");
  } catch (err) {
    next(err);
  }
}
