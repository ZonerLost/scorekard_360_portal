import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const defaultSwaggerEnabled =
  process.env.NODE_ENV === "production" ? "false" : "true";

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.coerce.number().default(8080),

  MONGO_URI: z.string().min(1),

  CORS_ORIGIN: z.string().default("*"),

  JWT_ACCESS_SECRET: z.string().min(10),
  JWT_REFRESH_SECRET: z.string().min(10),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),

  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_REGION: z.string().min(1),
  AWS_S3_BUCKET: z.string().min(1),
  AWS_S3_PUBLIC_BASE_URL: z.string().optional().default(""),

  ADMIN_BOOTSTRAP_SECRET: z
    .string()
    .min(1)
    .default("change_me_admin_seed_secret"),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().default(120),

  SWAGGER_ENABLED: z
    .string()
    .default(defaultSwaggerEnabled)
    .transform((value) => {
      const normalized = value.trim().toLowerCase();
      return (
        normalized === "true" ||
        normalized === "1" ||
        normalized === "yes" ||
        normalized === "on"
      );
    }),
  SWAGGER_PASSWORD: z.string().optional().default(""),
  APP_WEB_URL: z.string().default("http://localhost:3000"),
});

export const env = envSchema.parse(process.env);
export type Env = typeof env;
