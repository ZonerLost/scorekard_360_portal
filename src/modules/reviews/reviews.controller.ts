import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import type { ReviewModerationState } from "./reviews.types";
import * as reviewsService from "./reviews.service";

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await reviewsService.createReview(user.id, user.role, req.body);

    return sendSuccess(
      res,
      { id: String(doc._id) },
      "Review submitted (pending approval)",
      201,
    );
  } catch (error) {
    next(error);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await reviewsService.updateReview(
      user.id,
      String(req.params.id),
      req.body,
      user.role === "admin",
    );

    return sendSuccess(res, { id: String(doc._id) }, "Review updated");
  } catch (error) {
    next(error);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await reviewsService.deleteReview(
      user.id,
      String(req.params.id),
      user.role === "admin",
    );

    return sendSuccess(res, data, "Review deleted");
  } catch (error) {
    next(error);
  }
}

export async function listProgram(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const isAdmin = req.user?.role === "admin";
    const data = await reviewsService.listProgramReviews(
      String(req.params.programId || req.params.id),
      req.query as any,
      !!isAdmin,
    );

    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function listProvider(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const isAdmin = req.user?.role === "admin";
    const data = await reviewsService.listProviderReviews(
      String(req.params.providerId || req.params.id),
      req.query as any,
      !!isAdmin,
    );

    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function coachRespond(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await reviewsService.createCoachResponse(
      user.id,
      user.role,
      String(req.params.id),
      req.body,
    );

    return sendSuccess(res, { id: String(doc._id) }, "Coach response added");
  } catch (error) {
    next(error);
  }
}

export async function updateCoachResponse(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const doc = await reviewsService.updateCoachResponse(
      user.id,
      user.role,
      String(req.params.id),
      req.body,
    );

    return sendSuccess(res, { id: String(doc._id) }, "Coach response updated");
  } catch (error) {
    next(error);
  }
}

export async function adminQueue(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await reviewsService.listModerationQueue(req.query as any);
    return sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

async function adminSetModerationState(
  req: Request,
  res: Response,
  next: NextFunction,
  state: ReviewModerationState,
  message: string,
) {
  try {
    const user = getAuthenticatedUser(req);
    const reason = String(req.body?.reason || "").trim();

    const doc = await reviewsService.setReviewModerationState(
      user.id,
      String(req.params.id),
      state,
      reason,
    );

    return sendSuccess(
      res,
      {
        id: String(doc._id),
        state: doc.moderation?.state || state,
      },
      message,
    );
  } catch (error) {
    next(error);
  }
}

export function adminApprove(req: Request, res: Response, next: NextFunction) {
  return adminSetModerationState(req, res, next, "approved", "Review approved");
}

export function adminReject(req: Request, res: Response, next: NextFunction) {
  return adminSetModerationState(req, res, next, "rejected", "Review rejected");
}

export function adminFlag(req: Request, res: Response, next: NextFunction) {
  return adminSetModerationState(req, res, next, "flagged", "Review flagged");
}

export async function adminSetStatusLegacy(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const state = req.body?.status as ReviewModerationState;
    const reason = String(req.body?.reason || "").trim();

    const doc = await reviewsService.setReviewModerationState(
      user.id,
      String(req.params.id),
      state,
      reason,
    );

    return sendSuccess(
      res,
      { id: String(doc._id), state: doc.moderation?.state || state },
      "Moderation updated",
    );
  } catch (error) {
    next(error);
  }
}
