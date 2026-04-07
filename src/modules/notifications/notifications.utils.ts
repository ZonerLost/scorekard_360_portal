import { resolveMediaUrl } from "../../shared/utils/mediaUrl";
import type { NotificationIntent, NotificationType } from "./notifications.types";

export function parsePaging(query: any) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function mapIntentFromType(
  type: NotificationType,
  meta: Record<string, unknown>,
): NotificationIntent {
  if (type === "account_status") {
    return meta.suspendedAt || meta.status === "suspended" ? "danger" : "success";
  }

  if (type === "verification_status") {
    const status = String(meta.status || "").toLowerCase();
    if (status === "approved") return "success";
    if (status === "rejected") return "danger";
    if (status === "pending") return "warning";
  }

  if (type === "review_moderated") {
    const state = String(meta.state || "").toLowerCase();
    if (state === "approved") return "success";
    if (state === "rejected" || state === "flagged") return "danger";
  }

  if (
    type === "system_update" ||
    type === "link_accepted"
  ) {
    return "success";
  }

  if (
    type === "verification_requested" ||
    type === "review_submitted" ||
    type === "content_reported"
  ) {
    return "warning";
  }

  return "info";
}

export async function mapNotification(item: any) {
  const meta = item.meta || {};

  return {
    id: String(item._id),
    type: item.type,
    intent: mapIntentFromType(item.type, meta),
    title: item.title,
    message: item.message,
    image: {
      key: item.imageKey || null,
      url: await resolveMediaUrl(item.imageKey),
    },
    entityType: item.entityType || null,
    entityId: item.entityId ? String(item.entityId) : null,
    isRead: !!item.isRead,
    readAt: item.readAt || null,
    meta,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}
