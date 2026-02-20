import { buildPublicUrl } from "./s3";

function isS3Key(value: string): boolean {
  const normalized = String(value || "").trim();
  if (!normalized) return false;
  if (!normalized.includes("/")) return false;
  if (normalized.includes("://")) return false;
  if (/\s/.test(normalized)) return false;
  return true;
}

export function resolveMediaUrl(key: string | null | undefined): string {
  if (!isS3Key(String(key || ""))) return "";
  return buildPublicUrl(String(key).trim());
}
