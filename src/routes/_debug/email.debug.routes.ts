import { Router, type Request, type Response } from "express";
import { emailConfig, getEmailProvider } from "../../config/email";
import { sendDebugEmail } from "../../shared/services/email/email.service";

const router = Router();

function resolveSecureForPort(port: number, configuredSecure: boolean): boolean {
  if (port === 587) return false;
  if (port === 465) return true;
  return configuredSecure;
}

function getRecipient(req: Request): string {
  const queryTo = typeof req.query.to === "string" ? req.query.to.trim() : "";
  if (queryTo) return queryTo;

  const body = req.body as { to?: unknown } | undefined;
  if (body && typeof body.to === "string") return body.to.trim();

  return "";
}

async function handler(req: Request, res: Response) {
  const to = getRecipient(req);

  const responseBase = {
    providerUsed: getEmailProvider(),
    configuredProvider: emailConfig.provider,
    smtpHost: emailConfig.smtpHost,
    smtpPort: emailConfig.smtpPort,
    secure: resolveSecureForPort(emailConfig.smtpPort, emailConfig.smtpSecure),
    user: emailConfig.smtpUser,
    from: emailConfig.from,
    passLength: emailConfig.smtpPass.length,
  };

  if (!to) {
    return res.status(400).json({
      ...responseBase,
      sendResult: "failed",
      error: 'Recipient is required. Use query "to" or JSON body {"to":"email@example.com"}',
    });
  }

  try {
    const sendResult = await sendDebugEmail(to);
    return res.status(200).json({
      ...responseBase,
      sendResult,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return res.status(500).json({
      ...responseBase,
      sendResult: "failed",
      error: message,
    });
  }
}

router.route("/email/test").get(handler).post(handler);

export default router;
