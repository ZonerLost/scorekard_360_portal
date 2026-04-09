export type VendorRegistrationDTO = {
  registrationScope?: string;
  companyName?: string;
  businessName?: string;
  contactNumber?: string;
  description?: string;
  bio?: string;
  sport?: string;
  cityLocation?: string;
  photoUrl?: string;
  companyLogoKey?: string;
  logoKey?: string;
  documentUrl?: string;
  documentUrls?: string[];
  documentKeys?: string[];
};

export type VendorAboutDTO = {
  companyName?: string;
  businessName?: string;
  email?: string;
  contactNumber?: string;
  description?: string;
  bio?: string;
  sport?: string;
  cityLocation?: string;
  photoUrl?: string;
  companyLogoKey?: string;
  logoKey?: string;
  phoneNumber?: string;
  category?: string;
};

export type VendorDocumentDTO = {
  documentUrl?: string;
  documentUrls?: string[];
  documentKeys?: string[];
};
