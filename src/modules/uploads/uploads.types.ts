export type UploadFolder =
  | "avatars"
  | "campaigns"
  | "documents"
  | "highlights"
  | "reviews"
  | "programs"
  | "sponsors"
  | "misc";

export type PresignUploadRequest = {
  fileName: string;
  contentType: string; // image/jpeg, image/png, application/pdf etc
  folder?: UploadFolder;
};

export type PresignUploadResponse = {
  key: string;
  uploadUrl: string;
  expiresAt: number; // unix seconds
  publicUrl: string; // may be s3://... if bucket is private
};

export type PresignGetResponse = {
  key: string;
  downloadUrl: string;
  expiresAt: number;
};

export type DeleteResponse = {
  deleted: true;
  key: string;
};
