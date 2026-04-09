import type { Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as service from "./auth.service";
import type { RegisterDTO, SignupUploadDTO } from "./auth.types";

export async function register(req: Request, res: Response) {
  const dto = (req as any).validated.body as RegisterDTO;
  const data = await service.register(dto);
  return sendSuccess(res, data, "Registered. Verification code sent.");
}

export async function presignSignupUpload(req: Request, res: Response) {
  const dto = (req as any).validated.body as SignupUploadDTO;
  const data = await service.presignSignupUpload(dto);
  return sendSuccess(res, data, "Signup upload URL created");
}

export async function verifyEmail(req: Request, res: Response) {
  const { email, code } = (req as any).validated.body;
  const data = await service.verifyEmail(email, code);
  return sendSuccess(res, data, "Email verified");
}

export async function resendEmailCode(req: Request, res: Response) {
  const { email } = (req as any).validated.body;
  const data = await service.resendEmailCode(email);
  return sendSuccess(res, data, "Verification code sent");
}

export async function login(req: Request, res: Response) {
  const { email, password } = (req as any).validated.body;
  const data = await service.login(email, password);
  return sendSuccess(res, data, "Logged in");
}

export async function refresh(req: Request, res: Response) {
  const { refreshToken } = (req as any).validated.body;
  const data = await service.refresh(refreshToken);
  return sendSuccess(res, data, "Refreshed");
}

export async function logout(req: Request, res: Response) {
  const user = getAuthenticatedUser(req);
  const data = await service.logout(user.id);
  return sendSuccess(res, data, "Logged out");
}

export async function forgotPassword(req: Request, res: Response) {
  const { email } = (req as any).validated.body;
  const data = await service.forgotPassword(email);
  return sendSuccess(res, data, "If account exists, a code has been sent.");
}

export async function resetPassword(req: Request, res: Response) {
  const { email, code, newPassword } = (req as any).validated.body;
  const data = await service.resetPassword(email, code, newPassword);
  return sendSuccess(res, data, "Password changed");
}

export async function acceptInvite(req: Request, res: Response) {
  const { token, password } = (req as any).validated.body;
  const data = await service.acceptInvite(token, password);
  return sendSuccess(res, data, "Invite accepted");
}
