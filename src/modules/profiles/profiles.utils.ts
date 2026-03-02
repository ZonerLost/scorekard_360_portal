import { AppError } from "../../middlewares/error.middleware";
import { resolveMediaUrl, isS3Key } from "../../shared/utils/media";

export async function resolveMediaField(key: string | null | undefined) {
  const normalized = String(key || "").trim();
  if (!isS3Key(normalized)) return { key: null, url: null };
  const url = await resolveMediaUrl(normalized);
  return { key: normalized, url };
}

export function requireObjectIdLike(id: string, name = "id") {
  const v = String(id || "").trim();
  if (!v) throw new AppError(`${name} is required`, 422, "VALIDATION_ERROR");
  return v;
}
