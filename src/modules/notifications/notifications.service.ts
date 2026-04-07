import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { UserModel } from "../users/user.model";
import Notification from "./notification.model";
import type {
  CreateAdminNotificationDTO,
  CreateNotificationDTO,
  ListNotificationsQuery,
  NotificationType,
} from "./notifications.types";
import { NOTIFICATION_TYPES } from "./notifications.types";
import { mapNotification, parsePaging } from "./notifications.utils";

const notificationTypeSet = new Set<NotificationType>(NOTIFICATION_TYPES);

function toObjectId(value: string, fieldName: string) {
  if (!mongoose.Types.ObjectId.isValid(value)) {
    throw new AppError(`${fieldName} is invalid`, 422, ERRORS.VALIDATION_ERROR);
  }

  return new mongoose.Types.ObjectId(value);
}

function toNotificationLookupId(notificationId: string) {
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new AppError("Notification not found", 404, ERRORS.NOT_FOUND);
  }

  return new mongoose.Types.ObjectId(notificationId);
}

function validateNotificationType(value: unknown) {
  if (!value) return undefined;
  if (typeof value !== "string" || !notificationTypeSet.has(value as NotificationType)) {
    throw new AppError(
      "type is invalid",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  return value as NotificationType;
}

export async function createNotification(dto: CreateNotificationDTO) {
  const doc = await Notification.create({
    userId: toObjectId(dto.userId, "userId"),
    type: dto.type,
    title: dto.title,
    message: dto.message,
    imageKey: dto.imageKey || null,
    entityType: dto.entityType || "system",
    entityId: dto.entityId ? toObjectId(dto.entityId, "entityId") : null,
    meta: dto.meta || {},
  });
  return doc;
}

export async function createManyNotifications(dtos: CreateNotificationDTO[]) {
  if (!dtos.length) return [];
  const payload = dtos.map((dto) => ({
    userId: toObjectId(dto.userId, "userId"),
    type: dto.type,
    title: dto.title,
    message: dto.message,
    imageKey: dto.imageKey || null,
    entityType: dto.entityType || "system",
    entityId: dto.entityId ? toObjectId(dto.entityId, "entityId") : null,
    meta: dto.meta || {},
  }));
  return Notification.insertMany(payload);
}

export async function createNotificationForAdmins(
  dto: CreateAdminNotificationDTO,
  options?: { excludeUserIds?: string[] },
) {
  const excludeUserIds = new Set(
    (options?.excludeUserIds || []).filter(Boolean).map(String),
  );

  const admins = await UserModel.find(
    {
      role: "admin",
      isActive: true,
      suspendedAt: null,
    },
    { _id: 1 },
  ).lean();

  const payload = admins
    .map((admin: any) => String(admin._id))
    .filter((id) => !excludeUserIds.has(id))
    .map((userId) => ({
      ...dto,
      userId,
    }));

  return createManyNotifications(payload);
}

export async function listNotifications(
  userId: string,
  query: ListNotificationsQuery,
) {
  const { page, limit, skip } = parsePaging(query);
  const type = validateNotificationType(query.type);

  const filter: any = { userId: toObjectId(userId, "userId") };
  if (query.unreadOnly === "true") filter.isRead = false;
  if (type) filter.type = type;

  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: await Promise.all(items.map(mapNotification)),
  };
}

export async function getNotificationById(userId: string, notificationId: string) {
  const item = await Notification.findOne({
    _id: toNotificationLookupId(notificationId),
    userId: toObjectId(userId, "userId"),
  }).lean();

  if (!item) throw new AppError("Notification not found", 404, ERRORS.NOT_FOUND);
  return mapNotification(item);
}

export async function getUnreadCount(userId: string) {
  const count = await Notification.countDocuments({
    userId: toObjectId(userId, "userId"),
    isRead: false,
  });
  return { unreadCount: count };
}

export async function markAsRead(userId: string, notificationId: string) {
  const item = await Notification.findOneAndUpdate(
    {
      _id: toNotificationLookupId(notificationId),
      userId: toObjectId(userId, "userId"),
    },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  ).lean();

  if (!item) throw new AppError("Notification not found", 404, ERRORS.NOT_FOUND);
  return mapNotification(item);
}

export async function markAllAsRead(userId: string) {
  const result = await Notification.updateMany(
    { userId: toObjectId(userId, "userId"), isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );

  return {
    success: true,
    updatedCount: result.modifiedCount || 0,
  };
}

export async function deleteNotification(userId: string, notificationId: string) {
  const item = await Notification.findOneAndDelete({
    _id: toNotificationLookupId(notificationId),
    userId: toObjectId(userId, "userId"),
  }).lean();

  if (!item) throw new AppError("Notification not found", 404, ERRORS.NOT_FOUND);
  return { deleted: true, id: String(item._id) };
}

export async function clearAllNotifications(userId: string) {
  const result = await Notification.deleteMany({ userId: toObjectId(userId, "userId") });
  return { deleted: true, deletedCount: result.deletedCount || 0 };
}
