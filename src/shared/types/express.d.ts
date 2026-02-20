import "express";
import type { Role } from "../constants/roles";

declare global {
  namespace Express {
    interface UserPayload {
      id: string;
      role: Role;
      email?: string;
    }

    interface Request {
      user?: UserPayload;
    }
  }
}

export {};
