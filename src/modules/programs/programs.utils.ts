import type { SearchProgramsQuery } from "./programs.types";

export function parsePaging(q: SearchProgramsQuery) {
  const page = Math.max(1, Number(q.page || 1));
  const limit = Math.min(50, Math.max(1, Number(q.limit || 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function buildSearchFilter(q: SearchProgramsQuery) {
  const filter: any = { status: "published" };

  // Collect multi-field OR conditions as $and clauses so they don't collide
  const andClauses: any[] = [];

  const type = q.type || q.programType;
  if (type) {
    const t = String(type).trim();
    // type OR programType must match (not both AND)
    andClauses.push({ $or: [{ type: t }, { programType: t }] });
  }

  if (q.sport) {
    const sport = String(q.sport).trim();
    andClauses.push({ $or: [{ sports: sport }, { sport }] });
  }

  if (andClauses.length === 1) {
    Object.assign(filter, andClauses[0]);
  } else if (andClauses.length > 1) {
    filter.$and = andClauses;
  }

  if (q.ageGroup) filter.ageGroups = String(q.ageGroup).trim();

  if (q.q) {
    filter.$text = { $search: String(q.q).trim() };
  }

  return filter;
}

export function buildGeoQuery(q: SearchProgramsQuery) {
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
  const meters = km * 1000;

  return {
    $near: {
      $geometry: { type: "Point", coordinates: [lng, lat] },
      $maxDistance: meters,
    },
  };
}
