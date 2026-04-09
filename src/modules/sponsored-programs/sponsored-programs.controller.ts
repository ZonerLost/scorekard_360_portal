import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as service from "./sponsored-programs.service";
import type {
  CreateSponsoredProgramsDTO,
  SponsoredProgramsCatalogQuery,
  SponsoredProgramsListQuery,
} from "./sponsored-programs.types";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const query = ((req as any).validated?.query || req.query) as SponsoredProgramsListQuery;
    const data = await service.listSponsoredPrograms(user.id, query);
    return sendSuccess(res, data, "Sponsored programs fetched");
  } catch (err) {
    next(err);
  }
}

export async function catalog(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const query = ((req as any).validated?.query || req.query) as SponsoredProgramsCatalogQuery;
    const data = await service.getSponsoredProgramsCatalog(user.id, query);
    return sendSuccess(res, data, "Programs catalog fetched");
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateSponsoredProgramsDTO;
    const data = await service.createSponsoredPrograms(user.id, dto);
    return sendSuccess(res, data, "Sponsored program request submitted", 201);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await service.getSponsoredProgramById(
      user.id,
      String(req.params.id),
    );
    return sendSuccess(res, data, "Sponsored program fetched");
  } catch (err) {
    next(err);
  }
}
