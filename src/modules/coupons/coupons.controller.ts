import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as service from "./coupons.service";
import type {
  CouponsListQuery,
  CreateCouponDTO,
  UpdateCouponDTO,
} from "./coupons.types";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const query = ((req as any).validated?.query || req.query) as CouponsListQuery;
    const data = await service.listCoupons(user.id, query);
    return sendSuccess(res, data, "Coupons fetched");
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await service.getCouponById(user.id, String(req.params.id));
    return sendSuccess(res, data, "Coupon fetched");
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateCouponDTO;
    const data = await service.createCoupon(user.id, dto);
    return sendSuccess(res, data, "Coupon created", 201);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as UpdateCouponDTO;
    const data = await service.updateCoupon(
      user.id,
      String(req.params.id),
      dto,
    );
    return sendSuccess(res, data, "Coupon updated");
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await service.deleteCoupon(user.id, String(req.params.id));
    return sendSuccess(res, data, "Coupon deleted");
  } catch (err) {
    next(err);
  }
}
