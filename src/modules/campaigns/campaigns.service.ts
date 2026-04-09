import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import { deleteObject } from "../../shared/utils/s3";
import { createNotificationForAdmins } from "../notifications/notifications.service";
import Campaign, { type CampaignDocument } from "./campaign.model";
import {
  buildCampaignSearchFilter,
  mapCampaign,
  normalizeChoice,
  normalizeText,
  normalizeUrl,
  parsePaging,
  resolveBannerKey,
  toObjectId,
} from "./campaigns.utils";
import type {
  CampaignListQuery,
  CampaignRecord,
  CreateCampaignDTO,
  UpdateCampaignDTO,
} from "./campaigns.types";

async function getOwnedCampaignDoc(
  ownerId: string,
  campaignId: string,
): Promise<CampaignDocument> {
  const doc = (await Campaign.findOne({
    _id: toObjectId(campaignId, "id"),
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  })) as CampaignDocument | null;

  if (!doc) {
    throw new AppError("Campaign not found", 404, ERRORS.NOT_FOUND);
  }

  return doc;
}

async function getOwnedCampaignRecord(
  ownerId: string,
  campaignId: string,
): Promise<CampaignRecord> {
  const item = (await Campaign.findOne({
    _id: toObjectId(campaignId, "id"),
    ownerId: toObjectId(ownerId, "ownerId"),
    deletedAt: null,
  }).lean()) as CampaignRecord | null;

  if (!item) {
    throw new AppError("Campaign not found", 404, ERRORS.NOT_FOUND);
  }

  return item;
}

async function cleanupReplacedBanner(
  ownerId: string,
  currentKey: string | null | undefined,
  nextKey: string | null | undefined,
) {
  const current = normalizeText(currentKey);
  const next = normalizeText(nextKey);

  if (!current || current === next) {
    return;
  }

  if (!current.startsWith(`campaigns/users/${ownerId}/`)) {
    return;
  }

  try {
    await deleteObject({
      bucket: env.AWS_S3_BUCKET,
      key: current,
    });
  } catch (err) {
    logger.warn({ err, current, ownerId }, "Skipping old campaign banner cleanup");
  }
}

function notifyAdminsOfSubmission(params: {
  campaignId: string;
  ownerId: string;
  heading: string;
  sport: string;
  region: string;
  bannerKey?: string | null;
  resubmission?: boolean;
}) {
  return createNotificationForAdmins({
    type: "system",
    title: params.resubmission
      ? "Campaign resubmitted for review"
      : "New sponsor campaign submitted",
    message: params.resubmission
      ? `${params.heading} was updated and sent back for review.`
      : `${params.heading} was submitted for review in ${params.region}.`,
    imageKey: params.bannerKey || null,
    entityType: "system",
    meta: {
      campaignId: params.campaignId,
      ownerId: params.ownerId,
      heading: params.heading,
      sport: params.sport,
      region: params.region,
      status: "pending",
      resubmission: !!params.resubmission,
    },
  }).catch(() => null);
}

export async function listCampaigns(
  ownerId: string,
  query: CampaignListQuery,
) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildCampaignSearchFilter(ownerId, query);

  const [items, total] = await Promise.all([
    Campaign.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Campaign.countDocuments(filter),
  ]);

  const records = items as CampaignRecord[];

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: await Promise.all(records.map(mapCampaign)),
  };
}

export async function getCampaignById(ownerId: string, campaignId: string) {
  const item = await getOwnedCampaignRecord(ownerId, campaignId);
  return mapCampaign(item);
}

export async function createCampaign(ownerId: string, dto: CreateCampaignDTO) {
  const bannerKey = resolveBannerKey(ownerId, dto.bannerKey, dto.bannerImageKey);
  if (!bannerKey) {
    throw new AppError(
      "bannerKey is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const doc = await Campaign.create({
    ownerId: toObjectId(ownerId, "ownerId"),
    heading: normalizeText(dto.heading),
    link: normalizeUrl(dto.link, "link"),
    sport: normalizeChoice(dto.sport, "sport"),
    region: normalizeChoice(dto.region, "region"),
    bannerKey,
    status: "pending",
    clicks: 0,
    lastSubmittedAt: new Date(),
  });

  notifyAdminsOfSubmission({
    campaignId: String(doc._id),
    ownerId,
    heading: doc.heading,
    sport: doc.sport,
    region: doc.region,
    bannerKey: doc.bannerKey,
  });

  return getCampaignById(ownerId, String(doc._id));
}

export async function updateCampaign(
  ownerId: string,
  campaignId: string,
  dto: UpdateCampaignDTO,
) {
  const campaign = await getOwnedCampaignDoc(ownerId, campaignId);
  let shouldResubmit = false;

  if (dto.heading !== undefined) {
    const nextHeading = normalizeText(dto.heading);
    if (nextHeading !== campaign.heading) {
      campaign.heading = nextHeading;
      shouldResubmit = true;
    }
  }

  if (dto.link !== undefined) {
    const nextLink = normalizeUrl(dto.link, "link");
    if (nextLink !== campaign.link) {
      campaign.link = nextLink;
      shouldResubmit = true;
    }
  }

  if (dto.sport !== undefined) {
    const nextSport = normalizeChoice(dto.sport, "sport");
    if (nextSport !== campaign.sport) {
      campaign.sport = nextSport;
      shouldResubmit = true;
    }
  }

  if (dto.region !== undefined) {
    const nextRegion = normalizeChoice(dto.region, "region");
    if (nextRegion !== campaign.region) {
      campaign.region = nextRegion;
      shouldResubmit = true;
    }
  }

  const nextBannerKey = resolveBannerKey(ownerId, dto.bannerKey, dto.bannerImageKey);
  if (nextBannerKey && nextBannerKey !== campaign.bannerKey) {
    await cleanupReplacedBanner(ownerId, campaign.bannerKey, nextBannerKey);
    campaign.bannerKey = nextBannerKey;
    shouldResubmit = true;
  }

  if (shouldResubmit) {
    campaign.status = "pending";
    campaign.reviewNotes = "";
    campaign.reviewedBy = null;
    campaign.reviewedAt = null;
    campaign.lastSubmittedAt = new Date();
  }

  await campaign.save();

  if (shouldResubmit) {
    notifyAdminsOfSubmission({
      campaignId: String(campaign._id),
      ownerId,
      heading: campaign.heading,
      sport: campaign.sport,
      region: campaign.region,
      bannerKey: campaign.bannerKey,
      resubmission: true,
    });
  }

  return getCampaignById(ownerId, String(campaign._id));
}

export async function deleteCampaign(ownerId: string, campaignId: string) {
  const campaign = await getOwnedCampaignDoc(ownerId, campaignId);
  campaign.deletedAt = new Date();
  await campaign.save();

  return {
    deleted: true,
    id: String(campaign._id),
  };
}

export async function incrementCampaignClicks(campaignId: string) {
  const updated = (await Campaign.findOneAndUpdate(
    {
      _id: toObjectId(campaignId, "id"),
      deletedAt: null,
      status: "active",
    },
    {
      $inc: { clicks: 1 },
    },
    { new: true },
  ).lean()) as CampaignRecord | null;

  if (!updated) {
    throw new AppError("Campaign not found", 404, ERRORS.NOT_FOUND);
  }

  return {
    id: String(updated._id),
    clicks: Number(updated.clicks || 0),
  };
}
