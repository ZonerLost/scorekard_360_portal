import { createApp } from "./app";
import { env } from "./config/env";
import {
  emailConfig,
  getEmailProvider,
  getRedactedEmailConfig,
  setEmailProvider,
} from "./config/email";
import { logger } from "./config/logger";
import { connectMongo } from "./db/mongo";
import { ensureIndexes } from "./db/indexes";
import { verifyTransporter } from "./shared/services/email/smtpTransport";

async function bootstrap() {
  logger.info({ nodeEnv: env.NODE_ENV }, "Bootstrapping API server");

  await connectMongo();
  await ensureIndexes();
  logger.info(getRedactedEmailConfig(), "Email configuration loaded");

  if (getEmailProvider() === "smtp") {
    try {
      await verifyTransporter();
    } catch (err) {
      if (env.NODE_ENV === "development") {
        logger.warn(
          { err },
          "SMTP verification failed at startup; falling back to EMAIL_PROVIDER=log",
        );
        setEmailProvider("log");
        logger.warn(getRedactedEmailConfig(), "Email provider fallback applied");
      } else {
        logger.error({ err }, "SMTP verification failed at startup");
        if (emailConfig.smtpRequireVerify) throw err;
      }
    }
  }

  const app = createApp();

  if (env.NODE_ENV === "development") {
    logger.info("Debug routes enabled at /api/v1/_debug (development only)");
  }

  const port = Number(process.env.PORT || env.PORT || 8080);
  const host = "0.0.0.0";

  app.listen(port, host, () => {
    logger.info(
      { host, port, nodeEnv: env.NODE_ENV },
      `API running on http://localhost:${port}`,
    );
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, "Failed to bootstrap server");
  process.exit(1);
});
