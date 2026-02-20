import type { Request, Response, NextFunction } from "express";
import * as svc from "./providers.service";
import { sendSuccess } from "../../shared/utils/apiResponse";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.createProvider(user.id, req.body);
    return sendSuccess(
      res,
      { id: String(doc._id) },
      "Service provider created",
    );
  } catch (e) {
    next(e);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.updateProvider(
      user.id,
      String(req.params.id),
      req.body,
      user.role === "admin",
    );
    return sendSuccess(
      res,
      { id: String(doc._id) },
      "Service provider updated",
    );
  } catch (e) {
    next(e);
  }
}

export async function publish(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.publishProvider(
      user.id,
      String(req.params.id),
      user.role === "admin",
    );
    return sendSuccess(
      res,
      { id: String(doc._id), status: doc.status },
      "Published",
    );
  } catch (e) {
    next(e);
  }
}

export async function unpublish(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.unpublishProvider(
      user.id,
      String(req.params.id),
      user.role === "admin",
    );
    return sendSuccess(
      res,
      { id: String(doc._id), status: doc.status },
      "Unpublished",
    );
  } catch (e) {
    next(e);
  }
}

export async function getPublic(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await svc.getProviderPublic(String(req.params.id));
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function search(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await svc.searchProviders(req.query as any);
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function nearby(req: Request, res: Response, next: NextFunction) {
  try {
    const lng = Number(req.query.lng);
    const lat = Number(req.query.lat);
    const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : 25;
    const limit = req.query.limit ? Number(req.query.limit) : 10;

    const items = await svc.nearbyProviders(lng, lat, radiusKm, limit);
    return sendSuccess(res, { items });
  } catch (e) {
    next(e);
  }
}
