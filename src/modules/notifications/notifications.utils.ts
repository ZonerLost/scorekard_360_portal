import { resolveMediaUrl } from "../../shared/utils/mediaUrl";

export function parsePaging(query: any) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function mapNotification(item: any) {
  return {
    id: String(item._id),
    type: item.type,
    title: item.title,
    message: item.message,
    image: {
      key: item.imageKey || null,
      url: resolveMediaUrl(item.imageKey),
    },
    entityType: item.entityType || null,
    entityId: item.entityId ? String(item.entityId) : null,
    isRead: !!item.isRead,
    readAt: item.readAt || null,
    meta: item.meta || {},
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
