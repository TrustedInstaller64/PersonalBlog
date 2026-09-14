import type { ArticleDetail, ArticleSummary } from "@trustedinstaller/shared";
import type { SqliteConnection, SqliteValue } from "../db/driver.ts";

/** 标签名用单元分隔符拼接，避免与标签自身的字符冲突 */
const TAG_SEPARATOR = "\u001f";

export interface ArticleFilter {
  categorySlug?: string;
  tagSlug?: string;
  keyword?: string;
}

interface ArticleRow {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category_id: number | null;
  published_at: string | null;
  tag_names: string | null;
}

interface ArticleDetailRow extends ArticleRow {
  body_md: string;
  cover_path: string | null;
  updated_at: string;
}

const SELECT_FIELDS = `
  a.id, a.slug, a.title, a.summary, a.category_id, a.published_at,
  (
    SELECT group_concat(name, char(31)) FROM (
      SELECT t.name
      FROM article_tag at
      JOIN tag t ON t.id = at.tag_id
      WHERE at.article_id = a.id
      ORDER BY t.id
    )
  ) AS tag_names
`;

/**
 * 关键词走 LIKE 全表扫描而不是 FTS5。
 *
 * FTS5 的 unicode61 分词器把连续中文当成一个词，trigram 又要求查询至少
 * 三个字符，「博客」「教程」这类两字查询会静默返回空结果——比报错更难排查。
 * 实测五千行全表扫描在 0.5 毫秒量级，等文章数上千再考虑换。
 */
export function countArticles(db: SqliteConnection, filter: ArticleFilter): number {
  const { clause, params } = buildWhere(filter);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM article a
       LEFT JOIN category c ON c.id = a.category_id
       WHERE ${clause}`,
    )
    .get<{ total: number }>(...params);
  return row?.total ?? 0;
}

export function listArticles(
  db: SqliteConnection,
  filter: ArticleFilter,
  limit: number,
  offset: number,
): ArticleSummary[] {
  const { clause, params } = buildWhere(filter);
  const rows = db
    .prepare(
      `SELECT ${SELECT_FIELDS}
       FROM article a
       LEFT JOIN category c ON c.id = a.category_id
       WHERE ${clause}
       ORDER BY a.published_at DESC, a.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all<ArticleRow>(...params, limit, offset);
  return rows.map(toSummary);
}

export function findArticleBySlug(db: SqliteConnection, slug: string): ArticleDetail | undefined {
  const row = db
    .prepare(
      `SELECT ${SELECT_FIELDS}, a.body_md, a.cover_path, a.updated_at
       FROM article a
       WHERE a.slug = ? AND a.status = 'published'`,
    )
    .get<ArticleDetailRow>(slug);

  return row === undefined ? undefined : { ...toSummary(row), bodyMd: row.body_md, coverPath: row.cover_path, updatedAt: row.updated_at };
}

function buildWhere(filter: ArticleFilter): { clause: string; params: SqliteValue[] } {
  const conditions = ["a.status = 'published'"];
  const params: SqliteValue[] = [];

  if (filter.categorySlug !== undefined) {
    conditions.push("c.slug = ?");
    params.push(filter.categorySlug);
  }

  if (filter.tagSlug !== undefined) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM article_tag at
         JOIN tag t ON t.id = at.tag_id
         WHERE at.article_id = a.id AND t.slug = ?
       )`,
    );
    params.push(filter.tagSlug);
  }

  if (filter.keyword !== undefined && filter.keyword !== "") {
    const pattern = `%${escapeLike(filter.keyword)}%`;
    conditions.push(
      `(a.title LIKE ? ESCAPE '\\' OR a.summary LIKE ? ESCAPE '\\' OR a.body_md LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern, pattern, pattern);
  }

  return { clause: conditions.join(" AND "), params };
}

/** 不转义的话，用户搜「100%」会变成通配查询 */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function toSummary(row: ArticleRow): ArticleSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    categoryId: row.category_id,
    tags: row.tag_names === null ? [] : row.tag_names.split(TAG_SEPARATOR),
    publishedAt: row.published_at,
  };
}
