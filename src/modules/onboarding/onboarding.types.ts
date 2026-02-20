export type PrivacyVisibility = "public" | "private" | "invite_only";

export interface AboutDTO {
  fullName: string;
  gender?: string;
  cityLocation?: string;
  photoUrl?: string;
}

export type ParentAboutDTO = AboutDTO;
export type AthleteAboutDTO = AboutDTO;

export interface ParentInterestsDTO {
  interests: string[];
}

export interface RequestLinkAthleteDTO {
  athleteId: string;
}

export interface AcceptParentDTO {
  parentId: string;
}

export interface AthleteDobDTO {
  dob: string;
}

export interface AthleteSportDTO {
  sport: string;
  position?: string;
}

export interface InviteAthleteDTO {
  email: string;
}

export interface DocumentDTO {
  documentUrl: string;
}

export interface AthletePrivacyDTO {
  location?: PrivacyVisibility;
  positions?: PrivacyVisibility;
  achievements?: PrivacyVisibility;
  badges?: PrivacyVisibility;
  following?: PrivacyVisibility;
  reviews?: PrivacyVisibility;
}
