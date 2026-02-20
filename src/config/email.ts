import { env } from "./env";
import { logger } from "./logger";

export type EmailProvider = "smtp" | "log";

type EmailConfig = {
  provider: EmailProvider;
  from: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpTlsRejectUnauthorized: boolean;
  smtpDebug: boolean;
  smtpRequireVerify: boolean;
  smtpPassSource: "SMTP_PASS" | "EMAIL_PASSWORD";
};

function normalizeString(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

function parseBoolean(rawValue: string, envKey: string): boolean {
  const normalized = rawValue.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  throw new Error(`${envKey} must be "true" or "false"`);
}

function readBoolean(
  envKey: string,
  defaultValue: boolean,
): boolean {
  const value = normalizeString(process.env[envKey]);
  if (!value) return defaultValue;
  return parseBoolean(value, envKey);
}

function readPort(defaultPort = 587): number {
  const value = normalizeString(process.env.SMTP_PORT);
  if (!value) return defaultPort;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error("SMTP_PORT must be a positive integer");
  }
  return parsed;
}

function readProvider(): EmailProvider {
  const value = normalizeString(process.env.EMAIL_PROVIDER).toLowerCase();
  if (!value) return "log";
  if (value === "smtp" || value === "log") return value;
  throw new Error('EMAIL_PROVIDER must be either "smtp" or "log"');
}

function readSmtpPass(): {
  smtpPass: string;
  source: "SMTP_PASS" | "EMAIL_PASSWORD";
} {
  const smtpPass = normalizeString(process.env.SMTP_PASS).replace(/\s+/g, "");
  const legacyPassword = normalizeString(process.env.EMAIL_PASSWORD).replace(
    /\s+/g,
    "",
  );

  if (smtpPass) return { smtpPass, source: "SMTP_PASS" };
  if (legacyPassword) {
    logger.warn("EMAIL_PASSWORD is deprecated; use SMTP_PASS");
    return { smtpPass: legacyPassword, source: "EMAIL_PASSWORD" };
  }

  throw new Error("SMTP_PASS is required when EMAIL_PROVIDER=smtp");
}

function validateSmtpConfig(config: EmailConfig) {
  if (!config.from) {
    throw new Error("EMAIL_FROM is required when EMAIL_PROVIDER=smtp");
  }
  if (!config.smtpUser) {
    throw new Error("SMTP_USER is required when EMAIL_PROVIDER=smtp");
  }
  if (!config.smtpPass) {
    throw new Error("SMTP_PASS is required when EMAIL_PROVIDER=smtp");
  }
}

const provider = readProvider();
const smtpPort = readPort(587);
const smtpSecureDefault = smtpPort === 465;
const smtpSecure = readBoolean("SMTP_SECURE", smtpSecureDefault);
const smtpDebug = readBoolean("SMTP_DEBUG", env.NODE_ENV === "development");

let parsedEmailConfig: EmailConfig = {
  provider,
  from: normalizeString(process.env.EMAIL_FROM),
  smtpHost: normalizeString(process.env.SMTP_HOST) || "smtp.gmail.com",
  smtpPort,
  smtpSecure,
  smtpUser: normalizeString(process.env.SMTP_USER),
  smtpPass: "",
  smtpTlsRejectUnauthorized: readBoolean("SMTP_TLS_REJECT_UNAUTHORIZED", true),
  smtpDebug,
  smtpRequireVerify: readBoolean("SMTP_REQUIRE_VERIFY", false),
  smtpPassSource: "SMTP_PASS",
};

if (provider === "smtp") {
  const passData = readSmtpPass();
  parsedEmailConfig = {
    ...parsedEmailConfig,
    smtpPass: passData.smtpPass,
    smtpPassSource: passData.source,
  };
  validateSmtpConfig(parsedEmailConfig);
}

export const emailConfig = Object.freeze(parsedEmailConfig);

let runtimeEmailProvider: EmailProvider = emailConfig.provider;

export function getEmailProvider(): EmailProvider {
  return runtimeEmailProvider;
}

export function setEmailProvider(providerValue: EmailProvider) {
  runtimeEmailProvider = providerValue;
}

export function getRedactedEmailConfig() {
  return {
    provider: runtimeEmailProvider,
    configuredProvider: emailConfig.provider,
    host: emailConfig.smtpHost,
    port: emailConfig.smtpPort,
    secure: emailConfig.smtpSecure,
    user: emailConfig.smtpUser,
    from: emailConfig.from,
    passLength: emailConfig.smtpPass.length,
    tlsRejectUnauthorized: emailConfig.smtpTlsRejectUnauthorized,
    smtpDebug: emailConfig.smtpDebug,
    smtpPassSource: emailConfig.smtpPassSource,
  };
}
