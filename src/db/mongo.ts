import mongoose from "mongoose";
import { env } from "../config/env";
import { logger } from "../config/logger";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  listenersAttached: boolean;
};

declare global {
  // eslint-disable-next-line no-var
  var __mongoose: MongooseCache | undefined;
}

const globalWithMongoose = globalThis as typeof globalThis & {
  __mongoose?: MongooseCache;
};

const mongooseCache: MongooseCache = globalWithMongoose.__mongoose ?? {
  conn: null,
  promise: null,
  listenersAttached: false,
};

globalWithMongoose.__mongoose = mongooseCache;

function attachConnectionListeners() {
  if (mongooseCache.listenersAttached) return;

  mongoose.connection.on("error", (err) => {
    logger.error({ err }, "MongoDB error");
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected");
  });

  mongooseCache.listenersAttached = true;
}

export async function connectMongoOnce() {
  mongoose.set("strictQuery", true);

  if (mongooseCache.conn || mongoose.connection.readyState === 1) {
    mongooseCache.conn = mongoose;
    return mongooseCache.conn;
  }

  if (!mongooseCache.promise) {
    mongooseCache.promise = mongoose.connect(env.MONGO_URI).then((conn) => {
      attachConnectionListeners();
      logger.info({ mongo: conn.connection.name }, "MongoDB connected");
      return conn;
    });
  }

  try {
    mongooseCache.conn = await mongooseCache.promise;
    return mongooseCache.conn;
  } catch (err) {
    mongooseCache.promise = null;
    throw err;
  }
}

export async function connectMongo() {
  return connectMongoOnce();
}

export async function disconnectMongo() {
  await mongoose.disconnect();
  mongooseCache.conn = null;
  mongooseCache.promise = null;
  logger.info("MongoDB disconnected (manual)");
}
