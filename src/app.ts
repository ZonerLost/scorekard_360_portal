import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";

import { env } from "./config/env";
import { logger } from "./config/logger";
import { swaggerSpec } from "./config/swagger";
import { corsOptions } from "./config/cors";
import { connectMongoOnce } from "./db/mongo";
import { apiRateLimiter } from "./middlewares/rateLimit.middleware";
import { swaggerBasicAuth } from "./middlewares/swaggerAuth.middleware";
import routes from "./routes";
import healthRoutes from "./routes/health.routes";
import { errorMiddleware } from "./middlewares/error.middleware";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors(corsOptions));
  app.options(/.*/, cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: "2mb" }));

  app.use((req, res, next) => {
    const startedAt = process.hrtime.bigint();

    res.on("finish", () => {
      const durationNs = process.hrtime.bigint() - startedAt;
      const durationMs = Number(durationNs) / 1_000_000;

      logger.info({
        method: req.method,
        url: req.originalUrl || req.url,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      });
    });

    next();
  });

  app.use(async (_req, _res, next) => {
    try {
      await connectMongoOnce();
      next();
    } catch (err) {
      next(err);
    }
  });

  // Fast root checks
  app.get("/", (_req, res) => {
    return res.status(200).send("OK");
  });

  app.use("/", healthRoutes);
  app.use("/api/v1", healthRoutes);

  if (env.SWAGGER_ENABLED) {
    const swaggerGuards = env.SWAGGER_PASSWORD ? [swaggerBasicAuth] : [];
    const swaggerUiOptions = {
      explorer: true,
      swaggerOptions: { url: "/api/v1/docs.json" },
    };

    app.get("/api/v1/docs.json", ...swaggerGuards, (_req, res) => {
      return res.status(200).json(swaggerSpec);
    });

    app.use(
      "/docs",
      ...swaggerGuards,
      ...swaggerUi.serveFiles(swaggerSpec, swaggerUiOptions),
    );
    app.get(
      "/docs",
      ...swaggerGuards,
      swaggerUi.setup(swaggerSpec, swaggerUiOptions),
    );
    app.get(
      "/docs/",
      ...swaggerGuards,
      swaggerUi.setup(swaggerSpec, swaggerUiOptions),
    );
  }

  app.use("/api/v1", apiRateLimiter, routes);

  app.use((_req, res) =>
    res.status(404).json({ status: "error", message: "Route not found" }),
  );

  app.use(errorMiddleware);

  return app;
}

const app = createApp();

export default app;
