import type { SearchProvidersQuery } from "./providers.types";

export function parsePaging(q: SearchProvidersQuery) {
  const page = Math.max(1, Number(q.page || 1));
  const limit = Math.min(50, Math.max(1, Number(q.limit || 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function buildSearchFilter(q: SearchProvidersQuery) {
  const filter: any = { status: "published" };

  if (q.category) {
    const category = String(q.category).trim();
    filter.$or = [{ category }, { categories: category }, { title: category }];
  }

  if (q.sport) filter.sports = String(q.sport).trim();

  if (q.verified === "true") filter.verified = true;
  if (q.verified === "false") filter.verified = false;

  if (q.q) filter.$text = { $search: String(q.q).trim() };

  return filter;
}

export function buildGeoQuery(q: SearchProvidersQuery) {
  const lng = q.lng !== undefined ? Number(q.lng) : null;
  const lat = q.lat !== undefined ? Number(q.lat) : null;
  const radiusKm = q.radiusKm !== undefined ? Number(q.radiusKm) : null;

  if (
    lng === null ||
    lat === null ||
    !Number.isFinite(lng) ||
    !Number.isFinite(lat)
  )
    return null;

  const km = radiusKm && Number.isFinite(radiusKm) ? radiusKm : 25;
  return {
    $near: {
      $geometry: { type: "Point", coordinates: [lng, lat] },
      $maxDistance: km * 1000,
    },
  };
}
