import rateLimit from "express-rate-limit";
import { env } from "../config/env";

export const apiRateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    if (req.method === "OPTIONS") return true;

    const isHealthRoute =
      req.path === "/health" ||
      req.originalUrl === "/health" ||
      req.originalUrl === "/api/v1/health";

    if (isHealthRoute) return true;

    return false;
  },
});
