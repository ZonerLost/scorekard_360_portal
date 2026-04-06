import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import FAQ from "./faq.model";
import type {
  CreateFaqDTO,
  FaqCategory,
  FaqListQuery,
  UpdateFaqDTO,
} from "./content.types";
import {
  buildFaqFilter,
  mapFaqAdmin,
  normalizeText,
  parseFaqCategory,
  parsePaging,
  toObjectId,
} from "./content.utils";

function resolveCategory(value: unknown, fallback: FaqCategory = "Programs") {
  return parseFaqCategory(value) || fallback;
}

async function getFaqDocById(faqId: string) {
  const faq: any = await FAQ.findOne({
    _id: toObjectId(faqId, "id"),
    deletedAt: null,
  });

  if (!faq) {
    throw new AppError("FAQ not found", 404, ERRORS.NOT_FOUND);
  }

  return faq;
}

export async function listFaqs(query: FaqListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildFaqFilter(query);

  const [items, total] = await Promise.all([
    FAQ.find(filter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    FAQ.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: items.map((item: any) => mapFaqAdmin(item)),
  };
}

export async function getFaqById(faqId: string) {
  const faq = await FAQ.findOne({
    _id: toObjectId(faqId, "id"),
    deletedAt: null,
  }).lean();

  if (!faq) {
    throw new AppError("FAQ not found", 404, ERRORS.NOT_FOUND);
  }

  return mapFaqAdmin(faq);
}

export async function createFaq(adminUserId: string, dto: CreateFaqDTO) {
  const adminId = toObjectId(adminUserId, "adminUserId");
  const doc = await FAQ.create({
    question: normalizeText(dto.question),
    answer: normalizeText(dto.answer),
    category: resolveCategory(dto.category, "Programs"),
    createdBy: adminId,
    updatedBy: adminId,
  });

  return getFaqById(String(doc._id));
}

export async function updateFaq(
  adminUserId: string,
  faqId: string,
  dto: UpdateFaqDTO,
) {
  const faq = await getFaqDocById(faqId);

  if (dto.question !== undefined) {
    faq.question = normalizeText(dto.question);
  }
  if (dto.answer !== undefined) {
    faq.answer = normalizeText(dto.answer);
  }
  if (dto.category !== undefined) {
    faq.category = resolveCategory(dto.category, faq.category);
  }

  faq.updatedBy = toObjectId(adminUserId, "adminUserId");
  await faq.save();

  return getFaqById(String(faq._id));
}

export async function deleteFaq(adminUserId: string, faqId: string) {
  const faq = await getFaqDocById(faqId);
  faq.deletedAt = new Date();
  faq.updatedBy = toObjectId(adminUserId, "adminUserId");
  await faq.save();

  return {
    deleted: true,
    id: String(faq._id),
  };
}
