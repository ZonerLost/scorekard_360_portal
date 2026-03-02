type BuildInviteAthleteEmailParams = {
  inviteUrl: string;
  invitedByName?: string | null;
};

type InviteAthleteEmailContent = {
  subject: string;
  text: string;
  html: string;
};

export function buildInviteAthleteEmail({
  inviteUrl,
  invitedByName,
}: BuildInviteAthleteEmailParams): InviteAthleteEmailContent {
  const inviter = String(invitedByName || "").trim();
  const intro = inviter
    ? `${inviter} invited you to join ScoreKard as an athlete.`
    : "You were invited to join ScoreKard as an athlete.";

  const subject = "You have been invited to ScoreKard";
  const text = [
    intro,
    "",
    "Set your password and activate your athlete account using this link:",
    inviteUrl,
    "",
    "This link expires in 7 days.",
    "If you were not expecting this invitation, you can ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; color: #111827; line-height: 1.5;">
      <p>${intro}</p>
      <p>Set your password and activate your athlete account using this link:</p>
      <p style="margin: 16px 0;">
        <a href="${inviteUrl}" style="color: #2563eb;">Accept invitation</a>
      </p>
      <p style="word-break: break-all; color: #4b5563;">${inviteUrl}</p>
      <p>This link expires in 7 days.</p>
      <p style="color: #6b7280;">If you were not expecting this invitation, you can ignore this email.</p>
    </div>
  `.trim();

  return { subject, text, html };
}

