import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { corsOptions } from "./config/cors";
import { apiRateLimiter } from "./middlewares/rateLimit.middleware";
import routes from "./routes";
import { errorMiddleware } from "./middlewares/error.middleware";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));

  app.use(apiRateLimiter);

  app.use("/api/v1", routes);

  // 404
  app.use((_req, res) => res.status(404).json({ status: "error", message: "Route not found" }));

  // error handler
  app.use(errorMiddleware);

  return app;
}
