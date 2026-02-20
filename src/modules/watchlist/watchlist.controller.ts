import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as watchlistService from "./watchlist.service";

export async function toggle(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.toggleWatch(user.id, req.body);
    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function bookmarkProgram(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.bookmarkProgram(
      user.id,
      String(req.params.programId),
    );
    return sendSuccess(res, data, "Program bookmarked", 201);
  } catch (error) {
    next(error);
  }
}

export async function unbookmarkProgram(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.unbookmarkProgram(
      user.id,
      String(req.params.programId),
    );
    return sendSuccess(res, data, "Program removed from watchlist");
  } catch (error) {
    next(error);
  }
}

export async function followProgram(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.followProgram(
      user.id,
      String(req.params.programId),
    );
    return sendSuccess(res, data, "Program followed", 201);
  } catch (error) {
    next(error);
  }
}

export async function unfollowProgram(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.unfollowProgram(
      user.id,
      String(req.params.programId),
    );
    return sendSuccess(res, data, "Program unfollowed");
  } catch (error) {
    next(error);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.listWatchlist(user.id, req.query);
    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function listFollowing(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await watchlistService.listFollowing(user.id, req.query);
    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function compare(req: Request, res: Response, next: NextFunction) {
  try {
    const idsRaw = String(req.query.ids || "");
    const ids = idsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const data = await watchlistService.comparePrograms(ids);
    return sendSuccess(res, { items: data });
  } catch (error) {
    next(error);
  }
}
