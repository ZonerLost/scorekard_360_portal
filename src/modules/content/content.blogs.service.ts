import { AppError } from "../../middlewares/error.middleware";
import { ERRORS } from "../../shared/constants/errors";
import Blog from "./blog.model";
import type {
  BlogListQuery,
  BlogStatus,
  CreateBlogDTO,
  UpdateBlogDTO,
} from "./content.types";
import {
  buildBlogFilter,
  mapBlogAdmin,
  normalizeText,
  normalizeThumbnailInput,
  parseBlogStatus,
  parsePaging,
  toObjectId,
} from "./content.utils";

function resolveStatus(value: unknown, fallback: BlogStatus = "active") {
  return parseBlogStatus(value) || fallback;
}

async function getBlogDocById(blogId: string) {
  const blog: any = await Blog.findOne({
    _id: toObjectId(blogId, "id"),
    deletedAt: null,
  });

  if (!blog) {
    throw new AppError("Blog not found", 404, ERRORS.NOT_FOUND);
  }

  return blog;
}

export async function listBlogs(query: BlogListQuery) {
  const { page, limit, skip } = parsePaging(query);
  const filter = buildBlogFilter(query);

  const [items, total] = await Promise.all([
    Blog.find(filter)
      .sort({ updatedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Blog.countDocuments(filter),
  ]);

  return {
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
    items: await Promise.all(items.map((item: any) => mapBlogAdmin(item))),
  };
}

export async function getBlogById(blogId: string) {
  const blog = await Blog.findOne({
    _id: toObjectId(blogId, "id"),
    deletedAt: null,
  }).lean();

  if (!blog) {
    throw new AppError("Blog not found", 404, ERRORS.NOT_FOUND);
  }

  return mapBlogAdmin(blog);
}

export async function createBlog(adminUserId: string, dto: CreateBlogDTO) {
  const thumbnail = normalizeThumbnailInput(dto.thumbnailKey, dto.thumbnailUrl);
  if (!thumbnail.thumbnailKey && !thumbnail.thumbnailExternalUrl) {
    throw new AppError(
      "Thumbnail image is required",
      422,
      ERRORS.VALIDATION_ERROR,
    );
  }

  const adminId = toObjectId(adminUserId, "adminUserId");
  const doc = await Blog.create({
    title: normalizeText(dto.title),
    description: normalizeText(dto.description),
    content: normalizeText(dto.content),
    status: resolveStatus(dto.status, "active"),
    thumbnailKey: thumbnail.thumbnailKey,
    thumbnailExternalUrl: thumbnail.thumbnailExternalUrl,
    createdBy: adminId,
    updatedBy: adminId,
  });

  return getBlogById(String(doc._id));
}

export async function updateBlog(
  adminUserId: string,
  blogId: string,
  dto: UpdateBlogDTO,
) {
  const blog = await getBlogDocById(blogId);

  if (dto.title !== undefined) {
    blog.title = normalizeText(dto.title);
  }
  if (dto.description !== undefined) {
    blog.description = normalizeText(dto.description);
  }
  if (dto.content !== undefined) {
    blog.content = normalizeText(dto.content);
  }
  if (dto.status !== undefined) {
    blog.status = resolveStatus(dto.status, blog.status);
  }
  if (dto.thumbnailKey !== undefined || dto.thumbnailUrl !== undefined) {
    const thumbnail = normalizeThumbnailInput(dto.thumbnailKey, dto.thumbnailUrl);
    blog.thumbnailKey = thumbnail.thumbnailKey;
    blog.thumbnailExternalUrl = thumbnail.thumbnailExternalUrl;
  }

  blog.updatedBy = toObjectId(adminUserId, "adminUserId");
  await blog.save();

  return getBlogById(String(blog._id));
}

export async function deleteBlog(adminUserId: string, blogId: string) {
  const blog = await getBlogDocById(blogId);
  blog.deletedAt = new Date();
  blog.status = "inactive";
  blog.updatedBy = toObjectId(adminUserId, "adminUserId");
  await blog.save();

  return {
    deleted: true,
    id: String(blog._id),
  };
}
