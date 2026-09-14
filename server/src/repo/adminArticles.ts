import type { AdminArticleDetail, AdminArticleSummary, ArticleStatus } from "@trustedinstaller/shared";
import type { SqliteConnection } from "../db/driver.ts";
import { transaction } from "../db/transaction.ts";
import { slugify } from "../utils/slug.ts";

/** 落库前的形状：slug 已经定好、发布时间已经算好，不再有可选项 */
export interface ArticleInput {
  slug: string;
  title: string;
  summary: string;
  bodyMd: string;
  coverPath: string | null;
  categoryId: number | null;
  status: ArticleStatus;
  tags: string[];
  publishedAt: string | null;
}

const TAG_SEPARATOR = "\u001f";

export function listArticlesForAdmin(db: SqliteConnection): AdminArticleSummary[] {
  return db
    .prepare(
      `SELECT id, slug, title, status, published_at, updated_at
       FROM article
       ORDER BY COALESCE(published_at, updated_at) DESC, id DESC`,
    )
    .all<{
      id: number;
      slug: string;
      title: string;
      status: ArticleStatus;
      published_at: string | null;
      updated_at: string;
    }>()
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      status: row.status,
      publishedAt: row.published_at,
      updatedAt: row.updated_at,
    }));
}

export function findArticleForAdmin(
  db: SqliteConnection,
  id: number,
): AdminArticleDetail | undefined {
  const row = db
    .prepare(
      `SELECT a.id, a.slug, a.title, a.summary, a.body_md, a.cover_path, a.category_id,
              a.status, a.published_at, a.updated_at,
              (
                SELECT group_concat(name, char(31)) FROM (
                  SELECT t.name FROM article_tag at
                  JOIN tag t ON t.id = at.tag_id
                  WHERE at.article_id = a.id ORDER BY t.id
                )
              ) AS tag_names
       FROM article a WHERE a.id = ?`,
    )
    .get<{
      id: number;
      slug: string;
      title: string;
      summary: string;
      body_md: string;
      cover_path: string | null;
      category_id: number | null;
      status: ArticleStatus;
      published_at: string | null;
      updated_at: string;
      tag_names: string | null;
    }>(id);

  if (row === undefined) {
    return undefined;
  }

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    bodyMd: row.body_md,
    coverPath: row.cover_path,
    categoryId: row.category_id,
    status: row.status,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    tags: row.tag_names === null ? [] : row.tag_names.split(TAG_SEPARATOR),
  };
}

export function createArticle(db: SqliteConnection, input: ArticleInput): number {
  return transaction(db, () => {
    const id = db
      .prepare(
        `INSERT INTO article (slug, title, summary, body_md, cover_path, category_id, status, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.slug,
        input.title,
        input.summary,
        input.bodyMd,
        input.coverPath,
        input.categoryId,
        input.status,
        input.publishedAt,
      ).lastInsertRowid;

    syncTags(db, id, input.tags);
    return id;
  });
}

export function updateArticle(db: SqliteConnection, id: number, input: ArticleInput): void {
  transaction(db, () => {
    db.prepare(
      `UPDATE article
       SET slug = ?, title = ?, summary = ?, body_md = ?, cover_path = ?,
           category_id = ?, status = ?, published_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.slug,
      input.title,
      input.summary,
      input.bodyMd,
      input.coverPath,
      input.categoryId,
      input.status,
      input.publishedAt,
      new Date().toISOString(),
      id,
    );

    syncTags(db, id, input.tags);
  });
}

export function deleteArticle(db: SqliteConnection, id: number): void {
  transaction(db, () => {
    db.prepare("DELETE FROM article WHERE id = ?").run(id);
    dropOrphanTags(db);
  });
}

export function slugTaken(db: SqliteConnection, slug: string, exceptId?: number): boolean {
  const row = db
    .prepare("SELECT id FROM article WHERE slug = ? AND id <> ?")
    .get<{ id: number }>(slug, exceptId ?? -1);
  return row !== undefined;
}

/** 重建标签关联。标签本身按名字复用，不再被引用的行随后清掉。 */
function syncTags(db: SqliteConnection, articleId: number, tags: string[]): void {
  db.prepare("DELETE FROM article_tag WHERE article_id = ?").run(articleId);

  const insertTag = db.prepare("INSERT OR IGNORE INTO tag (slug, name) VALUES (?, ?)");
  const findTag = db.prepare("SELECT id FROM tag WHERE slug = ?");
  const link = db.prepare("INSERT OR IGNORE INTO article_tag (article_id, tag_id) VALUES (?, ?)");

  for (const name of tags) {
    const slug = slugify(name);
    if (slug === "") {
      continue;
    }
    insertTag.run(slug, name.trim());
    const tag = findTag.get<{ id: number }>(slug);
    if (tag !== undefined) {
      link.run(articleId, tag.id);
    }
  }

  dropOrphanTags(db);
}

function dropOrphanTags(db: SqliteConnection): void {
  db.prepare("DELETE FROM tag WHERE id NOT IN (SELECT tag_id FROM article_tag)").run();
}
