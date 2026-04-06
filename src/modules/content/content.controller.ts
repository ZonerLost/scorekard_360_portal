import type { NextFunction, Request, Response } from "express";
import { getAuthenticatedUser } from "../../middlewares/auth.middleware";
import { sendSuccess } from "../../shared/utils/apiResponse";
import * as blogsService from "./content.blogs.service";
import * as faqsService from "./content.faqs.service";
import * as flaggedService from "./content.flagged.service";
import type {
  BlogListQuery,
  CreateBlogDTO,
  CreateFaqDTO,
  FaqListQuery,
  FlaggedListQuery,
  UpdateBlogDTO,
  UpdateFaqDTO,
} from "./content.types";

export async function listBlogs(req: Request, res: Response, next: NextFunction) {
  try {
    const query = ((req as any).validated?.query || req.query) as BlogListQuery;
    const data = await blogsService.listBlogs(query);
    return sendSuccess(res, data, "Blogs fetched");
  } catch (err) {
    next(err);
  }
}

export async function getBlog(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await blogsService.getBlogById(String(req.params.id));
    return sendSuccess(res, data, "Blog fetched");
  } catch (err) {
    next(err);
  }
}

export async function createBlog(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateBlogDTO;
    const data = await blogsService.createBlog(user.id, dto);
    return sendSuccess(res, data, "Blog created", 201);
  } catch (err) {
    next(err);
  }
}

export async function updateBlog(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as UpdateBlogDTO;
    const data = await blogsService.updateBlog(user.id, String(req.params.id), dto);
    return sendSuccess(res, data, "Blog updated");
  } catch (err) {
    next(err);
  }
}

export async function removeBlog(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await blogsService.deleteBlog(user.id, String(req.params.id));
    return sendSuccess(res, data, "Blog deleted");
  } catch (err) {
    next(err);
  }
}

export async function listFaqs(req: Request, res: Response, next: NextFunction) {
  try {
    const query = ((req as any).validated?.query || req.query) as FaqListQuery;
    const data = await faqsService.listFaqs(query);
    return sendSuccess(res, data, "FAQs fetched");
  } catch (err) {
    next(err);
  }
}

export async function getFaq(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await faqsService.getFaqById(String(req.params.id));
    return sendSuccess(res, data, "FAQ fetched");
  } catch (err) {
    next(err);
  }
}

export async function createFaq(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as CreateFaqDTO;
    const data = await faqsService.createFaq(user.id, dto);
    return sendSuccess(res, data, "FAQ created", 201);
  } catch (err) {
    next(err);
  }
}

export async function updateFaq(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const dto = ((req as any).validated?.body || req.body) as UpdateFaqDTO;
    const data = await faqsService.updateFaq(user.id, String(req.params.id), dto);
    return sendSuccess(res, data, "FAQ updated");
  } catch (err) {
    next(err);
  }
}

export async function removeFaq(req: Request, res: Response, next: NextFunction) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await faqsService.deleteFaq(user.id, String(req.params.id));
    return sendSuccess(res, data, "FAQ deleted");
  } catch (err) {
    next(err);
  }
}

export async function listFlagged(req: Request, res: Response, next: NextFunction) {
  try {
    const query = ((req as any).validated?.query || req.query) as FlaggedListQuery;
    const data = await flaggedService.listFlaggedContent(query);
    return sendSuccess(res, data, "Flagged content fetched");
  } catch (err) {
    next(err);
  }
}

export async function getFlagged(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await flaggedService.getFlaggedContentById(String(req.params.id));
    return sendSuccess(res, data, "Flagged content fetched");
  } catch (err) {
    next(err);
  }
}

export async function approveFlagged(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const reason = String(((req as any).validated?.body || req.body)?.reason || "").trim();
    const data = await flaggedService.approveFlaggedContent(
      user.id,
      String(req.params.id),
      reason,
    );
    return sendSuccess(res, data, "Flagged content approved");
  } catch (err) {
    next(err);
  }
}

export async function escalateFlagged(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const reason = String(((req as any).validated?.body || req.body)?.reason || "").trim();
    const data = await flaggedService.escalateFlaggedContent(
      user.id,
      String(req.params.id),
      reason,
    );
    return sendSuccess(res, data, "Flagged content escalated");
  } catch (err) {
    next(err);
  }
}

export async function removeFlagged(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const user = getAuthenticatedUser(req);
    const data = await flaggedService.removeFlaggedContent(
      user.id,
      String(req.params.id),
    );
    return sendSuccess(res, data, "Flagged content removed");
  } catch (err) {
    next(err);
  }
}
