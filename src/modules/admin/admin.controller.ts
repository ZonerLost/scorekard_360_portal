import type { Request, Response } from "express";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as service from "./admin.service";

export async function bootstrap(req: Request, res: Response) {
  const { secret, email, password } = req.body;
  const data = await service.bootstrapAdmin(secret, email, password);
  return sendSuccess(res, data, "Admin created");
}

export async function listUsers(req: Request, res: Response) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const data = await service.listUsers(page, limit);
  return sendSuccess(res, data, "OK");
}

export async function suspend(req: Request, res: Response) {
  const data = await service.suspendUser(req.params.id, req.body.reason);
  return sendSuccess(res, data, "User suspended");
}

export async function unsuspend(req: Request, res: Response) {
  const data = await service.unsuspendUser(req.params.id);
  return sendSuccess(res, data, "User unsuspended");
}

export async function verifyParent(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await service.verifyParent(req.params.id, status, notes);
  return sendSuccess(res, data, "Parent verification updated");
}

export async function verifyAthlete(req: Request, res: Response) {
  const { status, notes } = req.body;
  const data = await service.verifyAthlete(req.params.id, status, notes);
  return sendSuccess(res, data, "Athlete verification updated");
}
