import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { migrate } from "../db/migrate.ts";
import { openDatabase } from "../db/open.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { countArticles, findArticleBySlug, listArticles } from "./articles.ts";

let db: SqliteConnection;

beforeEach(() => {
  db = openDatabase(":memory:");
  migrate(db);
  db.prepare("INSERT INTO category (id, scope, slug, name) VALUES (1, 'article', 'notes', '技术笔记')").run();
  db.prepare("INSERT INTO category (id, scope, slug, name) VALUES (2, 'article', 'essay', '随笔')").run();
});

function addArticle(options: {
  slug: string;
  title: string;
  summary?: string;
  body?: string;
  categoryId?: number | null;
  status?: string;
  publishedAt?: string | null;
}): number {
  const result = db
    .prepare(
      `INSERT INTO article (slug, title, summary, body_md, category_id, status, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      options.slug,
      options.title,
      options.summary ?? "",
      options.body ?? "",
      options.categoryId ?? null,
      options.status ?? "published",
      options.publishedAt ?? "2026-05-01T00:00:00Z",
    );
  return result.lastInsertRowid;
}

test("草稿不出现在前台列表里", () => {
  addArticle({ slug: "live", title: "已发布" });
  addArticle({ slug: "wip", title: "草稿中", status: "draft", publishedAt: null });

  const items = listArticles(db, {}, 10, 0);
  assert.equal(items.length, 1);
  assert.equal(items[0]?.slug, "live");
  assert.equal(countArticles(db, {}), 1);
});

test("按发布时间倒序，最新的排在最前", () => {
  addArticle({ slug: "older", title: "旧文", publishedAt: "2026-01-01T00:00:00Z" });
  addArticle({ slug: "newer", title: "新文", publishedAt: "2026-06-01T00:00:00Z" });

  assert.deepEqual(
    listArticles(db, {}, 10, 0).map((item) => item.slug),
    ["newer", "older"],
  );
});

test("两个汉字的查询能命中，这正是 FTS5 会静默返回空的地方", () => {
  addArticle({ slug: "blog", title: "搭建个人博客", summary: "从零开始" });
  addArticle({ slug: "other", title: "缓存策略", summary: "三种做法" });

  const items = listArticles(db, { keyword: "博客" }, 10, 0);
  assert.deepEqual(items.map((item) => item.slug), ["blog"]);
});

test("百分号被当作普通字符而不是通配符", () => {
  addArticle({ slug: "percent", title: "命中率提升到 100%", summary: "" });
  addArticle({ slug: "plain", title: "普通文章", summary: "" });

  // 不做转义的话 %100%% 会匹配到所有记录
  assert.deepEqual(
    listArticles(db, { keyword: "100%" }, 10, 0).map((item) => item.slug),
    ["percent"],
  );
  assert.equal(countArticles(db, { keyword: "100%" }), 1);
});

test("下划线同样被转义，不会变成单字符通配", () => {
  addArticle({ slug: "underscore", title: "命名用 snake_case", summary: "" });
  addArticle({ slug: "spaced", title: "命名用 snakeXcase", summary: "" });

  assert.deepEqual(
    listArticles(db, { keyword: "snake_case" }, 10, 0).map((item) => item.slug),
    ["underscore"],
  );
});

test("分类筛选与关键词可以叠加", () => {
  addArticle({ slug: "a", title: "Docker 入门", categoryId: 1 });
  addArticle({ slug: "b", title: "Docker 随笔", categoryId: 2 });
  addArticle({ slug: "c", title: "其他笔记", categoryId: 1 });

  const items = listArticles(db, { categorySlug: "notes", keyword: "Docker" }, 10, 0);
  assert.deepEqual(items.map((item) => item.slug), ["a"]);
});

test("标签以数组形式返回，没有标签时是空数组", () => {
  const id = addArticle({ slug: "tagged", title: "带标签的文章" });
  db.prepare("INSERT INTO tag (id, slug, name) VALUES (1, 'docker', 'Docker')").run();
  db.prepare("INSERT INTO tag (id, slug, name) VALUES (2, 'ops', '运维')").run();
  db.prepare("INSERT INTO article_tag (article_id, tag_id) VALUES (?, 1)").run(id);
  db.prepare("INSERT INTO article_tag (article_id, tag_id) VALUES (?, 2)").run(id);
  addArticle({ slug: "bare", title: "没有标签的文章" });

  const items = listArticles(db, {}, 10, 0);
  assert.deepEqual(items.find((item) => item.slug === "tagged")?.tags, ["Docker", "运维"]);
  assert.deepEqual(items.find((item) => item.slug === "bare")?.tags, []);
});

test("分页按 offset 取到不同批次", () => {
  for (let index = 0; index < 5; index += 1) {
    addArticle({
      slug: `post-${index}`,
      title: `第 ${index} 篇`,
      publishedAt: `2026-05-0${index + 1}T00:00:00Z`,
    });
  }

  const first = listArticles(db, {}, 2, 0).map((item) => item.slug);
  const second = listArticles(db, {}, 2, 2).map((item) => item.slug);
  assert.equal(first.length, 2);
  assert.equal(second.length, 2);
  assert.notDeepEqual(first, second);
});

test("详情能取到正文，草稿取不到", () => {
  addArticle({ slug: "detail", title: "有正文", body: "# 标题\n\n正文内容" });
  addArticle({ slug: "hidden", title: "草稿", status: "draft", publishedAt: null });

  assert.equal(findArticleBySlug(db, "detail")?.bodyMd, "# 标题\n\n正文内容");
  assert.equal(findArticleBySlug(db, "hidden"), undefined);
});
