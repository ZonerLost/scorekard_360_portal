import pino from "pino";

const isVercel = process.env.VERCEL === "1";
const isProd = process.env.NODE_ENV === "production" || isVercel;

let transport: any = undefined;

if (!isProd) {
  try {
    const prettyTarget = require.resolve("pino-pretty");
    transport = {
      target: prettyTarget,
      options: {
        colorize: true,
        translateTime: "SYS:standard",
        ignore: "pid,hostname",
      },
    };
  } catch {
    transport = undefined;
  }
}

export const isPrettyEnabled = !!transport;

export const logger = pino({
  level: process.env.LOG_LEVEL || (isProd ? "info" : "debug"),
  transport,
});
