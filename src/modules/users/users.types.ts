export type UserSafe = {
  id: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
  isActive: boolean;
  displayName?: string | null;
  avatarUrl?: string | null;
  createdAt: string;
};
