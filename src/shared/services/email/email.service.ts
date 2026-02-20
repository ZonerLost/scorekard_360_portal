import { env } from "../../../config/env";
import { emailConfig, getEmailProvider } from "../../../config/email";
import { logger } from "../../../config/logger";
import { getTransporter, logGmailAuthHint } from "./smtpTransport";
import { buildOtpEmail, type OtpEmailPurpose } from "./templates/otpEmail";

type SendOtpEmailParams = {
  to: string;
  code: string;
  purpose: OtpEmailPurpose;
};

export type EmailSendResult = "sent" | "logged";

function logEmailInDev(
  tag: string,
  to: string,
  subject: string,
  extra?: Record<string, string>,
) {
  if (env.NODE_ENV !== "development") return;

  const extras = extra
    ? Object.entries(extra)
        .map(([key, value]) => `${key}=${value}`)
        .join(" ")
    : "";
  const suffix = extras ? ` ${extras}` : "";
  console.log(`[EMAIL:${tag}] to=${to} subject=${subject}${suffix}`);
}

export async function sendOtpEmail({
  to,
  code,
  purpose,
}: SendOtpEmailParams): Promise<void> {
  const { subject, text, html } = buildOtpEmail({ code, purpose });
  const provider = getEmailProvider();

  if (provider === "smtp") {
    try {
      await getTransporter().sendMail({
        from: emailConfig.from,
        to,
        subject,
        text,
        html,
      });
    } catch (err) {
      logGmailAuthHint(err);
      throw err;
    }
    return;
  }

  logEmailInDev(purpose, to, subject, { code });

  if (env.NODE_ENV !== "development") {
    logger.warn(
      { provider, to, purpose },
      "Email provider is log in non-development environment; OTP not sent",
    );
  }
}

export async function sendDebugEmail(to: string): Promise<EmailSendResult> {
  const provider = getEmailProvider();
  const subject = "ScoreKard SMTP debug test";
  const text =
    "This is a debug email from scorekard-backend to validate SMTP credentials.";
  const html = `
    <div style="font-family: Arial, sans-serif;">
      <p>This is a debug email from scorekard-backend.</p>
      <p>SMTP credentials are currently valid for sending.</p>
    </div>
  `.trim();

  if (provider === "smtp") {
    try {
      await getTransporter().sendMail({
        from: emailConfig.from,
        to,
        subject,
        text,
        html,
      });
      return "sent";
    } catch (err) {
      logGmailAuthHint(err);
      throw err;
    }
  }

  logEmailInDev("debug_test", to, subject);
  return "logged";
}
