import type { Request, Response, NextFunction } from "express";
import { getAuthenticatedUser } from "../../../middlewares/auth.middleware";
import { sendSuccess } from "../../../shared/utils/apiResponse";
import * as svc from "./vendor.service";

export async function vendorMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.getVendorProfile(user.id);
    return sendSuccess(res, data, "Vendor profile fetched");
  } catch (e) {
    next(e);
  }
}

export async function updateAbout(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.updateVendorAbout(
      user.id,
      ((req as any).validated?.body || req.body) as any,
    );
    return sendSuccess(
      res,
      data,
      data?.emailVerificationRequired
        ? "Vendor profile updated. Verification code sent to the new email address."
        : "Vendor profile updated",
    );
  } catch (e) {
    next(e);
  }
}

export async function submitDocuments(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.submitVendorDocuments(user.id, req.body);
    return sendSuccess(res, data, "Vendor verification submitted");
  } catch (e) {
    next(e);
  }
}
