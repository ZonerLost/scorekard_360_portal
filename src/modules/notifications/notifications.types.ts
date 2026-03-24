export type NotificationType =
  | "system"
  | "program_update"
  | "provider_update"
  | "review_response"
  | "review_moderated"
  | "verification_status"
  | "link_request"
  | "link_accepted"
  | "account_status";

export type NotificationEntityType =
  | "program"
  | "provider"
  | "review"
  | "user"
  | "system"
  | null;

export type CreateNotificationDTO = {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  imageKey?: string | null;
  entityType?: NotificationEntityType;
  entityId?: string | null;
  meta?: Record<string, unknown>;
};

export type ListNotificationsQuery = {
  page?: number;
  limit?: number;
  unreadOnly?: string;
  type?: NotificationType;
};
