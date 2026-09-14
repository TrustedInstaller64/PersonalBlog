import type { FastifyInstance } from "fastify";
import { requireAuth, requireCsrf } from "../auth/guard.ts";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { badRequest, notFound } from "../http/errors.ts";
import {
  optionalString,
  optionalText,
  readId,
  readStatus,
  readTagList,
  requireId,
  requireString,
} from "../http/validate.ts";
import {
  createArticle,
  deleteArticle,
  findArticleForAdmin,
  listArticlesForAdmin,
  slugTaken,
  updateArticle,
  type ArticleInput,
} from "../repo/adminArticles.ts";
import { slugify } from "../utils/slug.ts";

export interface AdminArticleRouteDeps {
  db: SqliteConnection;
  config: ServerConfig;
}

const MAX_TITLE = 200;
const MAX_SUMMARY = 500;
const MAX_BODY = 400_000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

export function registerAdminArticleRoutes(
  app: FastifyInstance,
  { db, config }: AdminArticleRouteDeps,
): void {
  app.get("/api/admin/articles", (request) => {
    requireAuth(request, db);
    return { items: listArticlesForAdmin(db) };
  });

  app.get("/api/admin/articles/:id", (request) => {
    requireAuth(request, db);
    const { id } = request.params as { id: string };
    return loadArticle(readId(id));
  });

  app.post("/api/admin/articles", (request, reply) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const input = readArticleInput(request.body, undefined, null);
    const id = createArticle(db, input);
    reply.code(201);
    return { id, slug: input.slug };
  });

  app.put("/api/admin/articles/:id", (request) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const { id: rawId } = request.params as { id: string };
    const id = readId(rawId);
    const existing = loadArticle(id);

    const input = readArticleInput(request.body, id, existing.publishedAt);
    updateArticle(db, id, input);
    return { id, slug: input.slug };
  });

  app.delete("/api/admin/articles/:id", (request) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const { id: rawId } = request.params as { id: string };
    deleteArticle(db, readId(rawId));
    return { ok: true };
  });

  function loadArticle(id: number) {
    const article = findArticleForAdmin(db, id);
    if (article === undefined) {
      throw notFound("文章不存在");
    }
    return article;
  }

  function readArticleInput(
    body: unknown,
    id: number | undefined,
    previousPublishedAt: string | null,
  ): ArticleInput {
    const data = (body ?? {}) as Record<string, unknown>;

    const title = requireString(data.title, "标题", MAX_TITLE);
    const slug = optionalString(data.slug, "地址", 120) ?? slugify(title);
    if (slug === "") {
      throw badRequest("地址不能为空");
    }
    if (slugTaken(db, slug, id)) {
      throw badRequest("这个地址已经被别的文章用了");
    }

    const status = readStatus(data.status);
    const categoryId =
      data.categoryId === null || data.categoryId === undefined
        ? null
        : requireId(data.categoryId, "分类");

    return {
      slug,
      title,
      summary: optionalText(data.summary, "摘要", MAX_SUMMARY).trim(),
      bodyMd: optionalText(data.bodyMd, "正文", MAX_BODY),
      coverPath: optionalString(data.coverPath, "封面", 300),
      categoryId,
      status,
      tags: readTagList(data.tags, MAX_TAGS, MAX_TAG_LENGTH),
      publishedAt: resolvePublishedAt(status, data.publishedAt, previousPublishedAt),
    };
  }
}

/**
 * 首次发布时落上当前时间；改回草稿保留原时间，重新发布不会把日期刷新，
 * 免得旧文章因为一次编辑就跳到列表最前面。
 */
function resolvePublishedAt(
  status: "draft" | "published",
  requested: unknown,
  previous: string | null,
): string | null {
  if (status !== "published") {
    return previous;
  }
  if (typeof requested === "string" && requested.trim() !== "") {
    const parsed = new Date(requested);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return previous ?? new Date().toISOString();
}
