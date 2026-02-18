import { env } from "../../config/env";
import { buildPublicUrl, presignGetObject } from "./s3";

export function isS3Key(value: string): boolean {
  if (typeof value !== "string") return false;

  const normalized = value.trim();
  if (!normalized) return false;
  if (!normalized.includes("/")) return false;
  if (normalized.includes("://")) return false;
  if (/http/i.test(normalized)) return false;
  if (/\s/.test(normalized)) return false;

  return true;
}

export function belongsToUserKeyPrefix(
  key: string,
  userId: string,
  folder: string,
): boolean {
  if (!isS3Key(key)) return false;

  const normalizedUserId = userId.trim();
  const normalizedFolder = folder.trim().replace(/^\/+|\/+$/g, "");
  if (!normalizedUserId || !normalizedFolder) return false;

  const expectedPrefix = `${normalizedFolder}/users/${normalizedUserId}/`;
  return key.startsWith(expectedPrefix);
}

export async function resolveMediaUrl(key: string): Promise<string> {
  if (!isS3Key(key)) return "";

  const normalizedKey = key.trim();
  const hasPublicBase = Boolean((env.AWS_S3_PUBLIC_BASE_URL || "").trim());

  if (hasPublicBase) {
    return buildPublicUrl(normalizedKey);
  }

  return presignGetObject({
    bucket: env.AWS_S3_BUCKET,
    key: normalizedKey,
    expiresInSeconds: 300,
  });
}
