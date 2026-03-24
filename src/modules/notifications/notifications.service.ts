import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import Notification from "./notification.model";
import type { CreateNotificationDTO, ListNotificationsQuery } from "./notifications.types";
import { mapNotification, parsePaging } from "./notifications.utils";

export async function createNotification(dto: CreateNotificationDTO) {
  const doc = await Notification.create({
    userId: new mongoose.Types.ObjectId(dto.userId),
    type: dto.type,
    title: dto.title,
    message: dto.message,
    imageKey: dto.imageKey || null,
    entityType: dto.entityType || "system",
    entityId: dto.entityId ? new mongoose.Types.ObjectId(dto.entityId) : null,
    meta: dto.meta || {},
  });
  return doc;
}

export async function createManyNotifications(dtos: CreateNotificationDTO[]) {
  if (!dtos.length) return [];
  const payload = dtos.map((dto) => ({
    userId: new mongoose.Types.ObjectId(dto.userId),
    type: dto.type,
    title: dto.title,
    message: dto.message,
    imageKey: dto.imageKey || null,
    entityType: dto.entityType || "system",
    entityId: dto.entityId ? new mongoose.Types.ObjectId(dto.entityId) : null,
    meta: dto.meta || {},
  }));
  return Notification.insertMany(payload);
}

export async function listNotifications(
  userId: string,
  query: ListNotificationsQuery,
) {
  const { page, limit, skip } = parsePaging(query);

  const filter: any = { userId: new mongoose.Types.ObjectId(userId) };
  if (query.unreadOnly === "true") filter.isRead = false;
  if (query.type) filter.type = query.type;

  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
  ]);

  return { page, limit, total, items: items.map(mapNotification) };
}

export async function getUnreadCount(userId: string) {
  const count = await Notification.countDocuments({
    userId: new mongoose.Types.ObjectId(userId),
    isRead: false,
  });
  return { unreadCount: count };
}

export async function markAsRead(userId: string, notificationId: string) {
  const item = await Notification.findOneAndUpdate(
    { _id: notificationId, userId: new mongoose.Types.ObjectId(userId) },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true },
  ).lean();

  if (!item) throw new AppError("Notification not found", 404, "NOT_FOUND");
  return mapNotification(item);
}

export async function markAllAsRead(userId: string) {
  await Notification.updateMany(
    { userId: new mongoose.Types.ObjectId(userId), isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  return { success: true };
}

export async function deleteNotification(userId: string, notificationId: string) {
  const item = await Notification.findOneAndDelete({
    _id: notificationId,
    userId: new mongoose.Types.ObjectId(userId),
  }).lean();

  if (!item) throw new AppError("Notification not found", 404, "NOT_FOUND");
  return { deleted: true, id: String(item._id) };
}

export async function clearAllNotifications(userId: string) {
  await Notification.deleteMany({ userId: new mongoose.Types.ObjectId(userId) });
  return { deleted: true };
}
