import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as svc from "./notifications.service";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.listNotifications(user.id, req.query as any);
    return sendSuccess(res, data, "Notifications fetched");
  } catch (err) {
    next(err);
  }
}

export async function getOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.getNotificationById(user.id, String(req.params.id));
    return sendSuccess(res, data, "Notification fetched");
  } catch (err) {
    next(err);
  }
}

export async function unreadCount(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.getUnreadCount(user.id);
    return sendSuccess(res, data, "Unread count fetched");
  } catch (err) {
    next(err);
  }
}

export async function readOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.markAsRead(user.id, String(req.params.id));
    return sendSuccess(res, data, "Notification marked as read");
  } catch (err) {
    next(err);
  }
}

export async function readAll(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.markAllAsRead(user.id);
    return sendSuccess(res, data, "All notifications marked as read");
  } catch (err) {
    next(err);
  }
}

export async function removeOne(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.deleteNotification(user.id, String(req.params.id));
    return sendSuccess(res, data, "Notification deleted");
  } catch (err) {
    next(err);
  }
}

export async function clearAll(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await svc.clearAllNotifications(user.id);
    return sendSuccess(res, data, "All notifications cleared");
  } catch (err) {
    next(err);
  }
}
