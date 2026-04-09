import { env } from "../../config/env";
import { AppError } from "../../middlewares/error.middleware";
import {
  buildPublicUrl,
  deleteObject,
  presignGetObject,
  presignPutObject,
} from "../../shared/utils/s3";
import type {
  PresignUploadRequest,
  PresignUploadResponse,
  PresignGetResponse,
} from "./uploads.types";

const DEFAULT_UPLOAD_EXP_SECONDS = 60 * 5; // 5 min
const DEFAULT_GET_EXP_SECONDS = 60 * 5; // 5 min

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "video/mp4",
  "video/quicktime",
]);

function sanitizeFileName(name: string) {
  return name
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .slice(-120);
}

function extFromContentType(ct: string) {
  if (ct === "image/jpeg") return "jpg";
  if (ct === "image/png") return "png";
  if (ct === "image/webp") return "webp";
  if (ct === "application/pdf") return "pdf";
  if (ct === "video/mp4") return "mp4";
  if (ct === "video/quicktime") return "mov";
  return "";
}

function makeKey(params: {
  userId: string;
  folder: string;
  fileName: string;
  contentType: string;
}) {
  const safeName = sanitizeFileName(params.fileName || "file");
  const ext = extFromContentType(params.contentType);
  const stamp = Date.now();
  const rand = Math.random().toString(16).slice(2, 10);

  // keep a clean predictable prefix structure
  return `${params.folder}/users/${params.userId}/${stamp}-${rand}-${safeName}${ext && !safeName.endsWith(`.${ext}`) ? `.${ext}` : ""}`;
}

function makeSignupKey(params: {
  scope: string;
  folder: string;
  fileName: string;
  contentType: string;
}) {
  const safeName = sanitizeFileName(params.fileName || "file");
  const ext = extFromContentType(params.contentType);
  const stamp = Date.now();
  const rand = Math.random().toString(16).slice(2, 10);

  return `${params.folder}/registrations/vendors/${params.scope}/${stamp}-${rand}-${safeName}${ext && !safeName.endsWith(`.${ext}`) ? `.${ext}` : ""}`;
}

function assertSignupScope(scope: string) {
  const normalized = String(scope || "").trim();
  if (!normalized || !/^[a-zA-Z0-9_-]{8,80}$/.test(normalized)) {
    throw new AppError("scope is invalid", 422, "VALIDATION_ERROR");
  }
  return normalized;
}

export async function createPresignedUpload(
  userId: string,
  req: PresignUploadRequest,
): Promise<PresignUploadResponse> {
  const folder = (req.folder || "misc").toLowerCase();

  if (!req.fileName || !req.contentType) {
    throw new AppError(
      "fileName and contentType are required",
      422,
      "VALIDATION_ERROR",
    );
  }

  if (!ALLOWED_CONTENT_TYPES.has(req.contentType)) {
    throw new AppError(
      `Unsupported contentType: ${req.contentType}`,
      422,
      "VALIDATION_ERROR",
    );
  }

  const key = makeKey({
    userId,
    folder,
    fileName: req.fileName,
    contentType: req.contentType,
  });
  const uploadUrl = await presignPutObject({
    bucket: env.AWS_S3_BUCKET,
    key,
    contentType: req.contentType,
    expiresInSeconds: DEFAULT_UPLOAD_EXP_SECONDS,
  });

  const expiresAt = Math.floor(Date.now() / 1000) + DEFAULT_UPLOAD_EXP_SECONDS;

  return {
    key,
    uploadUrl,
    expiresAt,
    publicUrl: buildPublicUrl(key),
  };
}

export async function createPresignedSignupUpload(
  scope: string,
  req: PresignUploadRequest,
): Promise<PresignUploadResponse> {
  const folder = String(req.folder || "").toLowerCase();
  const normalizedScope = assertSignupScope(scope);

  if (!req.fileName || !req.contentType) {
    throw new AppError(
      "fileName and contentType are required",
      422,
      "VALIDATION_ERROR",
    );
  }

  if (folder !== "avatars" && folder !== "documents") {
    throw new AppError(
      "folder must be avatars or documents",
      422,
      "VALIDATION_ERROR",
    );
  }

  if (!ALLOWED_CONTENT_TYPES.has(req.contentType)) {
    throw new AppError(
      `Unsupported contentType: ${req.contentType}`,
      422,
      "VALIDATION_ERROR",
    );
  }

  const key = makeSignupKey({
    scope: normalizedScope,
    folder,
    fileName: req.fileName,
    contentType: req.contentType,
  });

  const uploadUrl = await presignPutObject({
    bucket: env.AWS_S3_BUCKET,
    key,
    contentType: req.contentType,
    expiresInSeconds: DEFAULT_UPLOAD_EXP_SECONDS,
  });

  const expiresAt = Math.floor(Date.now() / 1000) + DEFAULT_UPLOAD_EXP_SECONDS;

  return {
    key,
    uploadUrl,
    expiresAt,
    publicUrl: buildPublicUrl(key),
  };
}

export async function createPresignedGet(
  key: string,
): Promise<PresignGetResponse> {
  if (!key?.trim())
    throw new AppError("key is required", 422, "VALIDATION_ERROR");

  const downloadUrl = await presignGetObject({
    bucket: env.AWS_S3_BUCKET,
    key,
    expiresInSeconds: DEFAULT_GET_EXP_SECONDS,
  });

  const expiresAt = Math.floor(Date.now() / 1000) + DEFAULT_GET_EXP_SECONDS;

  return { key, downloadUrl, expiresAt };
}

export async function removeObject(key: string) {
  if (!key?.trim())
    throw new AppError("key is required", 422, "VALIDATION_ERROR");

  await deleteObject({ bucket: env.AWS_S3_BUCKET, key });
  return { deleted: true as const, key };
}
