import { createApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { connectMongo } from "./db/mongo";
import { ensureIndexes } from "./db/indexes";

async function bootstrap() {
  await connectMongo();
  await ensureIndexes();

  const app = createApp();

  app.listen(env.PORT, () => {
    logger.info(`API running on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, "Failed to bootstrap server");
  process.exit(1);
});
