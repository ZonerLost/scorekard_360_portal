import type { Role } from "../../shared/constants/roles";
import type { UploadFolder, PresignUploadResponse } from "../uploads/uploads.types";
import type { VendorRegistrationDTO } from "../profiles/vendor/vendor.types";

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

type NonVendorRole = Exclude<Role, "vendor">;

export type RegisterDTO =
  | {
      role: NonVendorRole;
      email: string;
      password: string;
    }
  | ({
      role: "vendor";
      email: string;
      password: string;
    } & VendorRegistrationDTO);

export type SignupUploadDTO = {
  role?: "vendor";
  scope: string;
  fileName: string;
  contentType: string;
  folder: Extract<UploadFolder, "avatars" | "documents">;
};

export type SignupUploadResult = PresignUploadResponse;

export type RegisterResult = {
  userId: string;
  role: Role;
  email: string;
  emailOtpSent: boolean;
  verificationStatus?: string | null;
  onboarding?: {
    step: number;
    completed: boolean;
  };
};

export type LoginResult = {
  user: {
    id: string;
    email: string;
    role: Role;
    isEmailVerified: boolean;
    displayName?: string | null;
    avatarUrl?: string | null;
  };
  tokens: AuthTokens;
};
