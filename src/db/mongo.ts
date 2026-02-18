import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../config/logger";

export async function connectMongo() {
  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGO_URI);

  logger.info({ mongo: mongoose.connection.name }, "MongoDB connected");

  mongoose.connection.on("error", (err) => {
    logger.error({ err }, "MongoDB error");
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });
}

export async function disconnectMongo() {
  await mongoose.disconnect();
  logger.info("MongoDB disconnected (manual)");
}
