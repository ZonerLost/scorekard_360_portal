export const NOTIFICATION_TYPES = [
  "system",
  "system_update",
  "program_update",
  "provider_update",
  "review_response",
  "review_moderated",
  "review_submitted",
  "verification_status",
  "verification_requested",
  "link_request",
  "link_accepted",
  "account_status",
  "user_registered",
  "coach_application",
  "content_reported",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_INTENTS = [
  "info",
  "success",
  "warning",
  "danger",
] as const;

export type NotificationIntent = (typeof NOTIFICATION_INTENTS)[number];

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

export type CreateAdminNotificationDTO = Omit<CreateNotificationDTO, "userId">;

export type ListNotificationsQuery = {
  page?: number;
  limit?: number;
  unreadOnly?: string;
  type?: NotificationType;
};
