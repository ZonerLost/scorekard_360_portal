import nodemailer, { type Transporter } from "nodemailer";
import { emailConfig } from "../../../config/email";
import { logger } from "../../../config/logger";

let smtpTransporter: Transporter | null = null;
let smtpVerifyPromise: Promise<void> | null = null;

function resolveSecureForPort(port: number, configuredSecure: boolean): boolean {
  if (port === 587) return false;
  if (port === 465) return true;
  return configuredSecure;
}

function normalizeErrorResponse(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const response = (err as any).response;
  return typeof response === "string" ? response : "";
}

export function isGmailAuthRejectedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const response = normalizeErrorResponse(err);
  const code = (err as any).code;
  const responseCode = (err as any).responseCode;
  return (
    code === "EAUTH" &&
    responseCode === 535 &&
    /5\.7\.8|BadCredentials|gmail/i.test(response)
  );
}

export function logGmailAuthHint(err: unknown) {
  if (!isGmailAuthRejectedError(err)) return;
  logger.error(
    {
      code: (err as any)?.code,
      responseCode: (err as any)?.responseCode,
      command: (err as any)?.command,
    },
    "Gmail rejected credentials. Use a Google App Password (requires 2-Step Verification). Ensure SMTP_USER matches the account that generated the app password.",
  );
}

export function getTransporter(): Transporter {
  if (smtpTransporter) return smtpTransporter;

  const effectiveSecure = resolveSecureForPort(
    emailConfig.smtpPort,
    emailConfig.smtpSecure,
  );

  if (effectiveSecure !== emailConfig.smtpSecure) {
    logger.warn(
      {
        smtpPort: emailConfig.smtpPort,
        configuredSecure: emailConfig.smtpSecure,
        effectiveSecure,
      },
      "Adjusted SMTP secure setting to match standard SMTP port",
    );
  }

  smtpTransporter = nodemailer.createTransport(
    {
      host: emailConfig.smtpHost,
      port: emailConfig.smtpPort,
      secure: effectiveSecure,
      auth: {
        user: emailConfig.smtpUser,
        pass: emailConfig.smtpPass,
        method: "LOGIN",
      },
      authMethod: "LOGIN",
      tls: {
        rejectUnauthorized: emailConfig.smtpTlsRejectUnauthorized,
      },
      logger: emailConfig.smtpDebug,
      debug: emailConfig.smtpDebug,
    },
    { from: emailConfig.from },
  );

  return smtpTransporter;
}

export async function verifyTransporter(): Promise<void> {
  if (!smtpVerifyPromise) {
    smtpVerifyPromise = getTransporter()
      .verify()
      .then(() => {
        logger.info("SMTP transporter verified");
      })
      .catch((err) => {
        logGmailAuthHint(err);
        smtpVerifyPromise = null;
        throw err;
      });
  }

  await smtpVerifyPromise;
}
