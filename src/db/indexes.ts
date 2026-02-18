import { logger } from "../config/logger";

// If you later add models that need ensured indexes at boot, call this from server.ts
export async function ensureIndexes() {
  try {
    // Example later:
    // await UserModel.syncIndexes();
    logger.info("Indexes ensured (placeholder)");
  } catch (err) {
    logger.error({ err }, "Failed to ensure indexes");
  }
}
