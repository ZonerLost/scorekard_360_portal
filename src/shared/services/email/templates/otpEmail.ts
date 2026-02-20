export type OtpEmailPurpose =
  | "verify_email"
  | "verify_email_resend"
  | "forgot_password";

type BuildOtpEmailParams = {
  code: string;
  purpose: OtpEmailPurpose;
};

type OtpEmailContent = {
  subject: string;
  text: string;
  html: string;
};

const PURPOSE_CONTENT: Record<
  OtpEmailPurpose,
  { subject: string; intro: string }
> = {
  verify_email: {
    subject: "Verify your email address",
    intro: "Use this one-time code to verify your email address.",
  },
  verify_email_resend: {
    subject: "Your new email verification code",
    intro: "Use this one-time code to complete email verification.",
  },
  forgot_password: {
    subject: "Reset your password",
    intro: "Use this one-time code to reset your password.",
  },
};

export function buildOtpEmail({
  code,
  purpose,
}: BuildOtpEmailParams): OtpEmailContent {
  const { subject, intro } = PURPOSE_CONTENT[purpose];

  const text = [
    intro,
    "",
    `Your code is ${code}.`,
    "This code expires in 10 minutes.",
    "",
    "If you did not request this code, you can ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.5;">
      <p>${intro}</p>
      <p style="margin: 16px 0; font-size: 18px;">
        Your code is <strong>${code}</strong>.
      </p>
      <p>This code expires in 10 minutes.</p>
      <p style="color: #6b7280;">If you did not request this code, you can ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}
