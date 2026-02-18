import type { ErrorCode } from "../constants/errors";

export type ApiSuccess<T> = {
  status: "success";
  message?: string;
  data?: T;
};

export type ApiError = {
  status: "error";
  message: string;
  code?: ErrorCode;
  details?: unknown;
};

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  pages: number;
};
