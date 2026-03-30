export type CoachAboutDTO = {
  fullName?: string;
  gender?: string;
  cityLocation?: string;
  photoUrl?: string; // S3 key
  bio?: string;
};

export type CoachSportsDTO = {
  sports?: string[];
  specializations?: string[];
  experienceYears?: number;
  certifications?: string[];
  currentTeams?: string[];
  achievements?: string[];
};
