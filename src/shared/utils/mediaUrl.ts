import { buildPublicUrl, presignGetObject } from "./s3";
import { env } from "../../config/env";

function isS3Key(value: string): boolean {
  const normalized = String(value || "").trim();
  if (!normalized) return false;
  if (!normalized.includes("/")) return false;
  if (normalized.includes("://")) return false;
  if (/\s/.test(normalized)) return false;
  return true;
}

export async function resolveMediaUrl(
  key: string | null | undefined,
): Promise<string> {
  if (!isS3Key(String(key || ""))) return "";
  const k = String(key).trim();
  const hasPublicBase = Boolean((env.AWS_S3_PUBLIC_BASE_URL || "").trim());
  if (hasPublicBase) return buildPublicUrl(k);
  return presignGetObject({
    bucket: env.AWS_S3_BUCKET,
    key: k,
    expiresInSeconds: 3600,
  });
}
