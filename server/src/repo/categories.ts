import type { Category } from "@trustedinstaller/shared";
import type { SqliteConnection } from "../db/driver.ts";

interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  count: number;
}

// 计数只算已发布的条目，草稿不该出现在前台的分类栏里。
// 文章与资源各写一条查询而不是拼动态表名，读起来更直白。
const ARTICLE_CATEGORIES = `
  SELECT c.id, c.slug, c.name, COUNT(a.id) AS count
  FROM category c
  LEFT JOIN article a ON a.category_id = c.id AND a.status = 'published'
  WHERE c.scope = 'article'
  GROUP BY c.id, c.slug, c.name, c.sort_order
  ORDER BY c.sort_order, c.id
`;

const RESOURCE_CATEGORIES = `
  SELECT c.id, c.slug, c.name, COUNT(r.id) AS count
  FROM category c
  LEFT JOIN resource r ON r.category_id = c.id AND r.status = 'published'
  WHERE c.scope = 'resource'
  GROUP BY c.id, c.slug, c.name, c.sort_order
  ORDER BY c.sort_order, c.id
`;

export function listArticleCategories(db: SqliteConnection): Category[] {
  return db.prepare(ARTICLE_CATEGORIES).all<CategoryRow>();
}

export function listResourceCategories(db: SqliteConnection): Category[] {
  return db.prepare(RESOURCE_CATEGORIES).all<CategoryRow>();
}
