export type ProgramType = "club" | "team" | "league";
export type SortBy = "nearest" | "topRated" | "mostReviewed" | "newest";

export type CreateProgramDTO = {
  name: string;

  // Canonical fields
  type?: ProgramType;
  sports?: string[];
  coverKey?: string | null;
  mediaKeys?: string[];
  email?: string;
  postcode?: string;

  // Backward-compatible / frontend variant fields
  programType?: ProgramType;
  sport?: string;
  heroImageKey?: string | null;   // alias for coverKey
  coverImageKey?: string | null;  // frontend variant (S3 key)
  thumbnailKey?: string | null;   // frontend variant (S3 key)
  thumbnailUrl?: string | null;   // alias: full URL accepted, coerced to key
  profileImageKey?: string | null; // alias: mobile "profile image" field
  supportEmail?: string;
  postalCode?: string;

  ageGroups?: string[];
  tags?: string[];

  addressLine?: string;
  city?: string;
  state?: string;
  country?: string;

  lng: number;
  lat: number;

  about?: string;
  phone?: string;
  verified?: boolean;

  // Allow creating as published in one call
  status?: "draft" | "published";

  headCoach?: {
    userId?: string | null;
    name: string;
    photoKey?: string | null;
    email?: string | null;
    sport?: string | null;
    experienceYears?: number;
    description?: string;
    certifications?: string[];
    specializations?: string[];
    currentTeams?: string[];
    achievements?: string[];
    registrationDate?: string | null;
  } | null;
};

export type UpdateProgramDTO = Partial<CreateProgramDTO> & {
  status?: "draft" | "published";
};

export type SearchProgramsQuery = {
  q?: string;
  sport?: string;
  programType?: ProgramType;
  type?: ProgramType;
  ageGroup?: string;

  minPrice?: number;
  maxPrice?: number;

  sortBy?: SortBy;

  lng?: number;
  lat?: number;
  radiusKm?: number;

  page?: number;
  limit?: number;
};
