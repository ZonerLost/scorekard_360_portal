import type { Request, Response, NextFunction } from "express";
import * as svc from "./programs.service";
import { sendSuccess } from "../../shared/utils/apiResponse";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.createProgram(user.id, req.body);
    return sendSuccess(res, { id: String(doc._id) }, "Program created");
  } catch (e) {
    next(e);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.updateProgram(
      user.id,
      String(req.params.id),
      req.body,
      user.role === "admin",
    );
    return sendSuccess(res, { id: String(doc._id) }, "Program updated");
  } catch (e) {
    next(e);
  }
}

export async function publish(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await svc.publishProgram(
      user.id,
      String(req.params.id),
      user.role === "admin",
    );
    return sendSuccess(
      res,
      { id: String(doc._id), status: doc.status },
      "Program published",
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
    const doc = await svc.unpublishProgram(
      user.id,
      String(req.params.id),
      user.role === "admin",
    );
    return sendSuccess(
      res,
      { id: String(doc._id), status: doc.status },
      "Program unpublished",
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
    const data = await svc.getProgramPublic(String(req.params.id));
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function search(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await svc.searchPrograms(req.query as any);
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

    const data = await svc.nearbyPrograms(lng, lat, radiusKm, limit);
    return sendSuccess(res, { items: data });
  } catch (e) {
    next(e);
  }
}

export async function follow(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await svc.followProgram(String(req.params.id));
    return sendSuccess(res, data, "Followed");
  } catch (e) {
    next(e);
  }
}

export async function unfollow(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await svc.unfollowProgram(String(req.params.id));
    return sendSuccess(res, data, "Unfollowed");
  } catch (e) {
    next(e);
  }
}

export async function compare(req: Request, res: Response, next: NextFunction) {
  try {
    const ids = String(req.query.ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const lat = req.query.lat !== undefined ? Number(req.query.lat) : undefined;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : undefined;

    const data = await svc.comparePrograms(ids, { lat, lng });
    return sendSuccess(res, { items: data });
  } catch (e) {
    next(e);
  }
}
