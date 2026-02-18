import type { Role } from "../../shared/constants/roles";

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type RegisterResult = {
  userId: string;
  role: Role;
  email: string;
  emailOtpSent: boolean;
};

export type LoginResult = {
  user: {
    id: string;
    email: string;
    role: Role;
    isEmailVerified: boolean;
  };
  tokens: AuthTokens;
};
