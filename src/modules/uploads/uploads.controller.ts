import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as service from "./uploads.service";

export async function presignUpload(req: Request, res: Response) {
  // requires auth
  const userId = req.user!.id;
  const data = await service.createPresignedUpload(userId, req.body);
  return sendSuccess(res, data, "Presigned upload URL created");
}

export async function presignGet(req: Request, res: Response) {
  const key = String(req.query.key || "");
  const data = await service.createPresignedGet(key);
  return sendSuccess(res, data, "Presigned download URL created");
}

export async function deleteFile(req: Request, res: Response) {
  const key = String(req.query.key || req.body?.key || "");
  const data = await service.removeObject(key);
  return sendSuccess(res, data, "File deleted");
}
