import mongoose from "mongoose";
import Provider from "./provider.model";
import type {
  CreateProviderDTO,
  SearchProvidersQuery,
  UpdateProviderDTO,
} from "./providers.types";
import { AppError } from "../../middlewares/error.middleware";
import {
  parsePaging,
  buildGeoQuery,
  buildSearchFilter,
} from "./providers.utils";
import { resolveMediaUrl } from "../../shared/utils/mediaUrl";

function dedupeStrings(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(
      values
        .map((value) => String(value || "").trim())
        .filter(Boolean),
    ),
  );
}

function normalizeCategory(dto: {
  category?: string;
  title?: string;
  categories?: string[];
}) {
  const explicit = String(dto.category || dto.title || "").trim();
  const list = Array.isArray(dto.categories)
    ? dto.categories.map((value) => String(value || "").trim()).filter(Boolean)
    : [];

  const categories = dedupeStrings([explicit, ...list]);
  return {
    category: categories[0] || "",
    categories,
  };
}

function normalizeBio(dto: { bio?: string; description?: string }) {
  return String(dto.bio || dto.description || "").trim();
}

function normalizePostcode(dto: { postcode?: string; postalCode?: string }) {
  return String(dto.postcode || dto.postalCode || "").trim();
}

function mapProviderCard(p: any) {
  const category = String(p.category || p.title || "").trim();

  return {
    id: String(p._id),
    displayName: p.displayName,
    name: p.displayName,
    category,
    typeLabel: category,
    verified: !!p.verified,

    addressLine: p.addressLine || "",
    city: p.city || "",
    state: p.state || "",
    distanceKm: null,

    ratingAvg: p.ratingAvg || 0,
    ratingCount: p.ratingCount || 0,

    avatar: {
      key: p.avatarKey || null,
      url: resolveMediaUrl(p.avatarKey),
    },
    categories: p.categories || [],
  };
}

export async function createProvider(ownerId: string, dto: CreateProviderDTO) {
  if (!dto.displayName) throw new AppError("displayName is required", 422);
  if (!Number.isFinite(dto.lng) || !Number.isFinite(dto.lat)) {
    throw new AppError("lng and lat are required", 422);
  }

  const { category, categories } = normalizeCategory(dto);
  const bio = normalizeBio(dto);
  const postcode = normalizePostcode(dto);

  const doc = await Provider.create({
    ownerId: new mongoose.Types.ObjectId(ownerId),

    displayName: dto.displayName.trim(),
    category,
    categories,

    title: category,

    bio,
    description: bio,

    verified: !!dto.verified,

    addressLine: dto.addressLine || "",
    city: dto.city || "",
    state: dto.state || "",
    postcode,
    postalCode: postcode,
    country: dto.country || "US",

    location: { type: "Point", coordinates: [dto.lng, dto.lat] },

    sports: dto.sports || [],
    ageGroups: dto.ageGroups || [],

    avatarKey: dto.avatarKey || null,
    hoursText: dto.hoursText || "",

    phone: dto.phone || "",
    email: dto.email || "",
    website: dto.website || "",
  });

  return doc;
}

export async function updateProvider(
  ownerId: string,
  providerId: string,
  dto: UpdateProviderDTO,
  isAdmin = false,
) {
  const provider: any = await Provider.findById(providerId);
  if (!provider) throw new AppError("Service provider not found", 404);

  if (!isAdmin && String(provider.ownerId) !== String(ownerId)) {
    throw new AppError("Not allowed", 403);
  }

  if (dto.displayName !== undefined) {
    provider.displayName = String(dto.displayName).trim();
  }

  if (
    dto.category !== undefined ||
    dto.title !== undefined ||
    dto.categories !== undefined
  ) {
    const { category, categories } = normalizeCategory({
      category: dto.category,
      title: dto.title,
      categories: dto.categories,
    });

    provider.category = category;
    provider.categories = categories;
    provider.title = category;
  }

  if (dto.bio !== undefined || dto.description !== undefined) {
    const bio = normalizeBio(dto);
    provider.bio = bio;
    provider.description = bio;
  }

  if (dto.verified !== undefined) provider.verified = !!dto.verified;

  if (dto.addressLine !== undefined) provider.addressLine = dto.addressLine || "";
  if (dto.city !== undefined) provider.city = dto.city || "";
  if (dto.state !== undefined) provider.state = dto.state || "";
  if (dto.postcode !== undefined || dto.postalCode !== undefined) {
    const postcode = normalizePostcode(dto);
    provider.postcode = postcode;
    provider.postalCode = postcode;
  }
  if (dto.country !== undefined) provider.country = dto.country || "US";

  if (dto.lng !== undefined || dto.lat !== undefined) {
    if (dto.lng === undefined || dto.lat === undefined) {
      throw new AppError("both lng and lat must be provided", 422);
    }

    const lng = Number(dto.lng);
    const lat = Number(dto.lat);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      throw new AppError("lng/lat invalid", 422);
    }

    provider.location = { type: "Point", coordinates: [lng, lat] };
  }

  if (dto.sports !== undefined) provider.sports = dto.sports || [];
  if (dto.ageGroups !== undefined) provider.ageGroups = dto.ageGroups || [];

  if (dto.avatarKey !== undefined) provider.avatarKey = dto.avatarKey || null;
  if (dto.hoursText !== undefined) provider.hoursText = dto.hoursText || "";

  if (dto.phone !== undefined) provider.phone = dto.phone || "";
  if (dto.email !== undefined) provider.email = dto.email || "";
  if (dto.website !== undefined) provider.website = dto.website || "";

  if (dto.status !== undefined) provider.status = dto.status;

  provider.lastActivityAt = new Date();
  await provider.save();
  return provider;
}

export async function publishProvider(
  ownerId: string,
  providerId: string,
  isAdmin = false,
) {
  return updateProvider(ownerId, providerId, { status: "published" }, isAdmin);
}

export async function unpublishProvider(
  ownerId: string,
  providerId: string,
  isAdmin = false,
) {
  return updateProvider(ownerId, providerId, { status: "draft" }, isAdmin);
}

export async function getProviderPublic(id: string) {
  const p: any = await Provider.findOne({
    _id: id,
    status: "published",
  }).lean();

  if (!p) throw new AppError("Service provider not found", 404);

  const category = String(p.category || p.title || "").trim();
  const bio = String(p.bio || p.description || "").trim();

  return {
    id: String(p._id),
    displayName: p.displayName,
    name: p.displayName,
    category,
    typeLabel: category,
    verified: !!p.verified,

    addressLine: p.addressLine || "",
    city: p.city || "",
    state: p.state || "",
    postcode: p.postcode || p.postalCode || "",
    distanceKm: null,

    categories: p.categories || [],
    sports: p.sports || [],
    ageGroups: p.ageGroups || [],

    avatar: { key: p.avatarKey || null, url: resolveMediaUrl(p.avatarKey) },

    bio,
    description: bio,
    hoursText: p.hoursText || "",

    phone: p.phone || "",
    email: p.email || "",
    website: p.website || "",

    ratingAvg: p.ratingAvg || 0,
    ratingCount: p.ratingCount || 0,

    gallery: (p.gallery || []).map((m: any) => ({
      type: m.type,
      key: m.key,
      url: resolveMediaUrl(m.key),
      caption: m.caption || "",
    })),
  };
}

export async function searchProviders(q: SearchProvidersQuery) {
  const { page, limit, skip } = parsePaging(q);
  const filter = buildSearchFilter(q);

  const geo = buildGeoQuery(q);
  if (geo) filter.location = geo;

  const sortBy = q.sortBy || "newest";
  let sort: any = { lastActivityAt: -1 };
  if (sortBy === "topRated") sort = { ratingAvg: -1, ratingCount: -1 };
  if (sortBy === "mostReviewed") sort = { ratingCount: -1, ratingAvg: -1 };

  const [items, total] = await Promise.all([
    Provider.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Provider.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    items: items.map(mapProviderCard),
  };
}

export async function nearbyProviders(
  lng: number,
  lat: number,
  radiusKm = 25,
  limit = 10,
) {
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    throw new AppError("lng/lat required", 422);
  }

  const filter: any = {
    status: "published",
    location: {
      $near: {
        $geometry: { type: "Point", coordinates: [lng, lat] },
        $maxDistance: radiusKm * 1000,
      },
    },
  };

  const items = await Provider.find(filter).limit(limit).lean();
  return items.map(mapProviderCard);
}
