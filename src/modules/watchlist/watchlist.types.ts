export type WatchTargetType = "program" | "provider";
export type WatchlistKind = "watchlist" | "follow";

export type ToggleWatchDTO = {
  targetType: WatchTargetType;
  targetId: string;
};

export type SaveProgramDTO = {
  programId: string;
};

export type WatchlistQuery = {
  page?: number;
  limit?: number;
  targetType?: WatchTargetType;
};
