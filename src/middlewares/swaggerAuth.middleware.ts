import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";

function unauthorized(res: Response) {
  res.setHeader("WWW-Authenticate", 'Basic realm="ScoreKard Swagger Docs"');
  return res
    .status(401)
    .json({ status: "error", message: "Unauthorized for Swagger docs" });
}

export function swaggerBasicAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const configuredPassword = env.SWAGGER_PASSWORD?.trim();

  if (!configuredPassword) {
    return next();
  }

  const header = req.headers.authorization;
  if (!header?.startsWith("Basic ")) {
    return unauthorized(res);
  }

  const encodedCredentials = header.slice("Basic ".length).trim();
  let decodedCredentials = "";

  try {
    decodedCredentials = Buffer.from(encodedCredentials, "base64").toString(
      "utf8",
    );
  } catch {
    return unauthorized(res);
  }

  const separatorIndex = decodedCredentials.indexOf(":");
  if (separatorIndex === -1) {
    return unauthorized(res);
  }

  const password = decodedCredentials.slice(separatorIndex + 1);
  if (password !== configuredPassword) {
    return unauthorized(res);
  }

  return next();
}
