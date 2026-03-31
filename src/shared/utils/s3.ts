import {
  S3Client,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { env } from "../../config/env";

export const s3 = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

export function buildPublicUrl(key: string) {
  const base = (env.AWS_S3_PUBLIC_BASE_URL || "").trim();
  if (base) return `${base.replace(/\/$/, "")}/${key}`;
  // Standard S3 HTTPS URL — works for public buckets / CloudFront-backed buckets
  return `https://${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`;
}

export async function presignPutObject(params: {
  bucket: string;
  key: string;
  contentType: string;
  expiresInSeconds: number;
}) {
  const cmd = new PutObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
    ContentType: params.contentType,
  });

  const url = await getSignedUrl(s3, cmd, {
    expiresIn: params.expiresInSeconds,
  });
  return url;
}

export async function presignGetObject(params: {
  bucket: string;
  key: string;
  expiresInSeconds: number;
}) {
  const cmd = new GetObjectCommand({
    Bucket: params.bucket,
    Key: params.key,
  });

  const url = await getSignedUrl(s3, cmd, {
    expiresIn: params.expiresInSeconds,
  });
  return url;
}

export async function deleteObject(params: { bucket: string; key: string }) {
  await s3.send(
    new DeleteObjectCommand({
      Bucket: params.bucket,
      Key: params.key,
    }),
  );
}
