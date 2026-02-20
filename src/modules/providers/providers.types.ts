export type ProviderStatus = "draft" | "published";
export type ProviderSortBy = "nearest" | "topRated" | "mostReviewed" | "newest";

export type CreateProviderDTO = {
  displayName: string;

  // Canonical fields
  category?: string;
  bio?: string;
  postcode?: string;

  // Backward-compatible aliases
  title?: string;
  description?: string;
  postalCode?: string;

  verified?: boolean;

  addressLine?: string;
  city?: string;
  state?: string;
  country?: string;

  lng: number;
  lat: number;

  categories?: string[];
  sports?: string[];
  ageGroups?: string[];

  avatarKey?: string | null;
  hoursText?: string;

  phone?: string;
  email?: string;
  website?: string;
};

export type UpdateProviderDTO = Partial<CreateProviderDTO> & {
  status?: ProviderStatus;
};

export type SearchProvidersQuery = {
  q?: string;
  category?: string;
  sport?: string;
  verified?: "true" | "false";

  sortBy?: ProviderSortBy;

  lng?: number;
  lat?: number;
  radiusKm?: number;

  page?: number;
  limit?: number;
};
