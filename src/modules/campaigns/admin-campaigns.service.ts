import mongoose from "mongoose";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { resolveMediaUrl } from "../../shared/utils/media";
import { createNotification } from "../notifications/notifications.service";
import { UserModel } from "../users/user.model";
import Campaign, { type CampaignDocument } from "./campaign.model";
import {
  mapCampaign,
  normalizeText,
  parsePaging,
  toObjectId,
} from "./campaigns.utils";
import type {
  CampaignListQuery,
  CampaignRecord,
  CampaignStatus,
} from "./campaigns.types";

type AdminCampaignListQuery = CampaignListQuery & { vendorId?: string };

type ReviewActionDTO = {
  notes?: string;
};

type VendorSnapshot = {
  id: string;
  businessName: string;
  email: string;
  sport: string;
  contactNumber: string;
  photoKey: string | null;
  photoUrl: string;
  verificationStatus: string;
} | null;

function buildAdminFilter(query: AdminCampaignListQuery) {
  const filter: Record<string, unknown> = {
    deletedAt: null,
  };

  const status = normalizeText(query.status).toLowerCase();
  if (status === "pending" || status === "active" || status === "rejected") {
    filter.status = status;
  }

  const sport = normalizeText(query.sport).toLowerCase();
  if (sport) {
    filter.sport = sport;
  }

  const region = normalizeText(query.region).toLowerCase();
  if (region) {
    filter.region = region;
  }

  if (query.vendorId) {
    filter.ownerId = toObjectId(query.vendorId, "vendorId");
  }

  const q = normalizeText(query.q);
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [
      { heading: rx },
      { link: rx },
      { sport: rx },
      { region: rx },
    ];
  }

  return filter;
}

async function buildVendorMap(
  ownerIds: mongoose.Types.ObjectId[],
): Promise<Map<string, VendorSnapshot>> {
  if (!ownerIds.length) return new Map();

  const uniqueIds = Array.from(new Set(ownerIds.map((id) => String(id))));
  const objectIds = uniqueIds.map((id) => new mongoose.Types.ObjectId(id));

  const users = await UserModel.find(
    { _id: { $in: objectIds } },
    {
      _id: 1,
      email: 1,
      "vendor.businessName": 1,
      "vendor.sport": 1,
      "vendor.contactNumber": 1,
      "vendor.photoUrl": 1,
      "vendor.verification.status": 1,
    },
  ).lean();

  const map = new Map<string, VendorSnapshot>();

  await Promise.all(
    users.map(async (user: any) => {
      const photoKey = user?.vendor?.photoUrl || null;
      const photoUrl = photoKey ? await resolveMediaUrl(photoKey) : "";
      map.set(String(user._id), {
        id: String(user._id),
        businessName: normalizeText(user?.vendor?.businessName),
        email: normalizeText(user?.email),
        sport: normalizeText(user?.vendor?.sport),
        contactNumber: normalizeText(user?.vendor?.contactNumber),
        photoKey,
        photoUrl,
        verificationStatus: normalizeText(
          user?.vendor?.verification?.status,
        ) || "none",
      });
    }),
  );

  return map;
}

async function mapCampaignForAdmin(
  item: CampaignRecord,
  vendorMap: Map<string, VendorSnapshot>,
) {
  const base = await mapCampaign(item);
  const vendor = vendorMap.get(String(item.ownerId)) || null;

  return {
    ...base,
    ownerId: String(item.ownerId),
    vendor,
  };
}

async function getCampaignDocOrThrow(
  campaignId: string,
): Promise<CampaignDocument> {
  const doc = (await Campaign.findOne({
    _id: toObjectId(campaignId, "id"),
    deletedAt: null,
  })) as CampaignDocument | null;

  if (!doc) {
    throw new AppError("Campaign not found", 404, ERRORS.NOT_FOUND);
  }

  return doc;
}

async function notifyVendorOfDecision(params: {
  ownerId: mongoose.Types.ObjectId;
  campaignId: string;
  heading: string;
  status: CampaignStatus;
  bannerKey: string | null;
  notes?: string | null;
}) {
  const approved = params.status === "active";
  const title = approved ? "Campaign approved" : "Campaign rejected";
  const message = approved
    ? `${params.heading} has been approved and is now live.`
    : params.notes
      ? `${params.heading} was rejected: ${params.notes}`
      : `${params.heading} was rejected by admin review.`;

  return createNotification({
    userId: String(params.ownerId),
    type: "system",
    title,
    message,
    imageKey: params.bannerKey || null,
    entityType: "system",
    meta: {
      campaignId: params.campaignId,
      status: params.status,
      notes: params.notes || null,
    },
  }).catch(() => null);
}

export async function listCampaignsForAdmin(query: AdminCampaignListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildAdminFilter(query);

  const [items, total] = await Promise.all([
    Campaign.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]);

  const records = items as CampaignRecord[];
  const vendorMap = await buildVendorMap(records.map((r) => r.ownerId));

  const mapped = await Promise.all(
    records.map((item) => mapCampaignForAdmin(item, vendorMap)),
  );

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: mapped,
  };
}

export async function getCampaignForAdmin(campaignId: string) {
  const item = (await Campaign.findOne({
    _id: toObjectId(campaignId, "id"),
    deletedAt: null,
  }).lean()) as CampaignRecord | null;

  if (!item) {
    throw new AppError("Campaign not found", 404, ERRORS.NOT_FOUND);
  }

  const vendorMap = await buildVendorMap([item.ownerId]);
  return mapCampaignForAdmin(item, vendorMap);
}

async function applyReviewDecision(
  adminUserId: string,
  campaignId: string,
  status: CampaignStatus,
  action?: ReviewActionDTO,
) {
  const campaign = await getCampaignDocOrThrow(campaignId);
  const notes = normalizeText(action?.notes);

  campaign.status = status;
  campaign.reviewNotes = notes;
  campaign.reviewedBy = toObjectId(adminUserId, "adminUserId");
  campaign.reviewedAt = new Date();

  await campaign.save();

  await notifyVendorOfDecision({
    ownerId: campaign.ownerId as mongoose.Types.ObjectId,
    campaignId: String(campaign._id),
    heading: campaign.heading,
    status,
    bannerKey: campaign.bannerKey,
    notes,
  });

  return getCampaignForAdmin(String(campaign._id));
}

export async function approveCampaign(
  adminUserId: string,
  campaignId: string,
  action?: ReviewActionDTO,
) {
  return applyReviewDecision(adminUserId, campaignId, "active", action);
}

export async function rejectCampaign(
  adminUserId: string,
  campaignId: string,
  action?: ReviewActionDTO,
) {
  return applyReviewDecision(adminUserId, campaignId, "rejected", action);
}
