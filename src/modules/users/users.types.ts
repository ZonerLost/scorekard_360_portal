export type UserSafe = {
  id: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
  isActive: boolean;
  firstName?: string | null;
  lastName?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  updatedAt?: string;
  suspendedAt?: string | null;
};

export type UpdateMyProfileDTO = {
  firstName?: string;
  lastName?: string;
};

export type ChangeMyPasswordDTO = {
  currentPassword: string;
  newPassword: string;
  confirmPassword?: string;
};
