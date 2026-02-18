export type ParentAboutPayload = {
  fullName: string;
  gender?: string;
  cityLocation?: string;
  photoUrl?: string;
};

export type AthleteAboutPayload = {
  fullName: string;
  gender?: string;
  cityLocation?: string;
  photoUrl?: string;
};

export type AthleteDobPayload = {
  dob: string; // ISO
};

export type AthleteSportPayload = {
  sport: string;
  position?: string;
};

export type AthletePrivacyPayload = {
  location?: "public" | "private" | "invite_only";
  positions?: "public" | "private" | "invite_only";
  achievements?: "public" | "private" | "invite_only";
  badges?: "public" | "private" | "invite_only";
  following?: "public" | "private" | "invite_only";
  reviews?: "public" | "private" | "invite_only";
};
