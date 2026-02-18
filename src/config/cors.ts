import type { CorsOptions } from "cors";
import { env } from "./env";

export const corsOptions: CorsOptions = {
  origin: (origin, cb) => {
    const allowed = env.CORS_ORIGIN;

    // allow server-to-server / Postman
    if (!origin) return cb(null, true);

    if (allowed === "*" || allowed.split(",").map(s => s.trim()).includes(origin)) {
      return cb(null, true);
    }
    return cb(new Error("CORS blocked: origin not allowed"), false);
  },
  credentials: true,
};
