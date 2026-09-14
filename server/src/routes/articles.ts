import { buildPage, resolvePaging } from "@trustedinstaller/shared";
import type { FastifyInstance } from "fastify";
import type { SqliteConnection } from "../db/driver.ts";
import { notFound } from "../http/errors.ts";
import { countArticles, findArticleBySlug, listArticles } from "../repo/articles.ts";
import { listArticleCategories } from "../repo/categories.ts";

export interface ArticleRouteDeps {
  db: SqliteConnection;
}

export function registerArticleRoutes(app: FastifyInstance, { db }: ArticleRouteDeps): void {
  // 搜索没有独立端点：顶栏搜索框提交后就是带着 q 落到这个列表上，
  // 关键词与分类筛选因此天然可以叠加。
  app.get("/api/articles", (request) => {
    const query = request.query as Record<string, string | undefined>;
    const paging = resolvePaging(query.page, query.pageSize);
    const filter = {
      categorySlug: query.category,
      tagSlug: query.tag,
      keyword: query.q,
    };

    const total = countArticles(db, filter);
    const items = listArticles(db, filter, paging.pageSize, paging.offset);
    return buildPage(items, total, paging);
  });

  app.get("/api/articles/:slug", (request) => {
    const { slug } = request.params as { slug: string };
    const article = findArticleBySlug(db, slug);
    if (article === undefined) {
      throw notFound("文章不存在");
    }
    return article;
  });

  app.get("/api/article-categories", () => listArticleCategories(db));
}
