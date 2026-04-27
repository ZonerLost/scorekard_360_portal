import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import * as svc from "./programs.service";
import * as watchlistSvc from "../watchlist/watchlist.service";
import { sendSuccess } from "../../shared/utils/apiResponse";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { resolveMediaUrl } from "../../shared/utils/mediaUrl";
import { AppError } from "../../middlewares/error.middleware";
import { logger } from "../../config/logger";

function assertObjectId(id: string | string[]) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Program not found", 404);
  }
}

export async function listMy(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.listMyPrograms(user.id, req.query as any);
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);

    // Dev logging — compare what arrived vs what was saved
    if (process.env.NODE_ENV !== "production") {
      logger.debug(
        {
          body_coverKey: req.body.coverKey,
          body_heroImageKey: req.body.heroImageKey,
          body_coverImageKey: req.body.coverImageKey,
          body_thumbnailKey: req.body.thumbnailKey,
          body_status: req.body.status,
          body_sports: req.body.sports,
          body_sport: req.body.sport,
        },
        "[programs.create] incoming body media fields",
      );
    }

    const doc: any = await svc.createProgram(user.id, req.body);

    if (process.env.NODE_ENV !== "production") {
      logger.debug(
        {
          doc_coverKey: doc.coverKey,
          doc_heroImageKey: doc.heroImageKey,
          doc_status: doc.status,
          doc_sports: doc.sports,
        },
        "[programs.create] saved document media fields",
      );
    }

    const coverKey =
      String(doc.coverKey || doc.heroImageKey || "").trim() || null;
    const thumbnailKey =
      String(doc.thumbnailKey || coverKey || "").trim() || null;

    const coverUrl = await resolveMediaUrl(coverKey);
    const thumbnailUrl =
      thumbnailKey && thumbnailKey !== coverKey
        ? await resolveMediaUrl(thumbnailKey)
        : coverUrl;

    return sendSuccess(
      res,
      {
        id: String(doc._id),
        name: doc.name,
        type: doc.type,
        programType: doc.programType,
        sports: doc.sports || [],
        sport: doc.sport || "",
        ageGroups: doc.ageGroups || [],
        status: doc.status,
        city: doc.city || "",
        state: doc.state || "",
        coverKey,
        thumbnailKey,
        thumbnailUrl,
        coverImageUrl: coverUrl,
        bannerUrl: coverUrl,
        cover: { key: coverKey, url: coverUrl },
        thumbnail: { key: thumbnailKey, url: thumbnailUrl },
        createdAt: doc.createdAt,
      },
      "Program created",
      201,
    );
  } catch (e) {
    next(e);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    assertObjectId(req.params.id);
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
    assertObjectId(req.params.id);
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
    assertObjectId(req.params.id);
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
    assertObjectId(req.params.id);
    const programId = String(req.params.id);
    const data = await svc.getProgramPublic(programId);

    const isFollowing = req.user
      ? await watchlistSvc.isFollowingProgram(req.user.id, programId)
      : false;

    return sendSuccess(res, { ...data, isFollowing });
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

export async function recordView(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    assertObjectId(req.params.id);
    const data = await svc.recordProgramView(String(req.params.id));
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function follow(req: Request, res: Response, next: NextFunction) {
  try {
    assertObjectId(req.params.id);
    const user = getAuthenticatedUser(req);
    const programId = String(req.params.id);

    const [data] = await Promise.all([
      svc.followProgram(programId),
      watchlistSvc.followProgram(user.id, programId),
    ]);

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
    assertObjectId(req.params.id);
    const user = getAuthenticatedUser(req);
    const programId = String(req.params.id);

    const [data] = await Promise.all([
      svc.unfollowProgram(programId),
      watchlistSvc.unfollowProgram(user.id, programId),
    ]);

    return sendSuccess(res, data, "Unfollowed");
  } catch (e) {
    next(e);
  }
}

export async function listFollowing(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistSvc.listFollowing(user.id, req.query);
    return sendSuccess(res, data);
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

export async function inviteCoach(req: Request, res: Response, next: NextFunction) {
  try {
    assertObjectId(req.params.id);
    const user = getAuthenticatedUser(req);
    const email = String(req.body.email || "").trim();
    if (!email) throw new AppError("email is required", 422);
    const data = await svc.inviteCoach(user.id, String(req.params.id), email);
    return sendSuccess(res, data, "Coach invited", 201);
  } catch (e) {
    next(e);
  }
}

export async function listProgramInvites(req: Request, res: Response, next: NextFunction) {
  try {
    assertObjectId(req.params.id);
    const user = getAuthenticatedUser(req);
    const data = await svc.listProgramInvites(user.id, String(req.params.id));
    return sendSuccess(res, { items: data });
  } catch (e) {
    next(e);
  }
}

export async function listMyCoachInvites(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.listMyCoachInvites(user.id);
    return sendSuccess(res, { items: data });
  } catch (e) {
    next(e);
  }
}

export async function acceptCoachInvite(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.respondToCoachInvite(user.id, String(req.params.inviteId), "accept");
    return sendSuccess(res, data, "Invite accepted");
  } catch (e) {
    next(e);
  }
}

export async function declineCoachInvite(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.respondToCoachInvite(user.id, String(req.params.inviteId), "decline");
    return sendSuccess(res, data, "Invite declined");
  } catch (e) {
    next(e);
  }
}

export async function listMyCoachPrograms(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.listCoachPrograms(user.id, req.query);
    return sendSuccess(res, data);
  } catch (e) {
    next(e);
  }
}

export async function listActiveProgramCoaches(req: Request, res: Response, next: NextFunction) {
  try {
    assertObjectId(req.params.id);
    const user = getAuthenticatedUser(req);
    const data = await svc.listActiveProgramCoaches(user.id, String(req.params.id));
    return sendSuccess(res, { items: data.items });
  } catch (e) {
    next(e);
  }
}
