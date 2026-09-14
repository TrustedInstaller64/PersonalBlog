import type { ResourceSummary } from "@trustedinstaller/shared";
import type { SqliteConnection, SqliteValue } from "../db/driver.ts";

export interface ResourceFilter {
  categorySlug?: string;
  keyword?: string;
}

interface ResourceRow {
  id: number;
  slug: string;
  title: string;
  description: string;
  category_id: number | null;
  version: string | null;
  file_name: string;
  file_ext: string;
  byte_size: number;
  download_count: number;
  published_at: string | null;
}

export interface ResourceFile {
  id: number;
  fileName: string;
  filePath: string;
  mimeType: string;
  byteSize: number;
}

const SELECT_FIELDS = `
  r.id, r.slug, r.title, r.description, r.category_id, r.version,
  r.file_name, r.file_ext, r.byte_size, r.download_count, r.published_at
`;

export function countResources(db: SqliteConnection, filter: ResourceFilter): number {
  const { clause, params } = buildWhere(filter);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total
       FROM resource r
       LEFT JOIN category c ON c.id = r.category_id
       WHERE ${clause}`,
    )
    .get<{ total: number }>(...params);
  return row?.total ?? 0;
}

export function listResources(
  db: SqliteConnection,
  filter: ResourceFilter,
  limit: number,
  offset: number,
): ResourceSummary[] {
  const { clause, params } = buildWhere(filter);
  return db
    .prepare(
      `SELECT ${SELECT_FIELDS}
       FROM resource r
       LEFT JOIN category c ON c.id = r.category_id
       WHERE ${clause}
       ORDER BY r.published_at DESC, r.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all<ResourceRow>(...params, limit, offset)
    .map(toSummary);
}

export function findResourceFile(db: SqliteConnection, slug: string): ResourceFile | undefined {
  const row = db
    .prepare(
      `SELECT id, file_name, file_path, mime_type, byte_size
       FROM resource
       WHERE slug = ? AND status = 'published'`,
    )
    .get<{
      id: number;
      file_name: string;
      file_path: string;
      mime_type: string;
      byte_size: number;
    }>(slug);

  if (row === undefined) {
    return undefined;
  }

  return {
    id: row.id,
    fileName: row.file_name,
    filePath: row.file_path,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
  };
}

export function incrementDownloadCount(db: SqliteConnection, id: number): void {
  db.prepare("UPDATE resource SET download_count = download_count + 1 WHERE id = ?").run(id);
}

function buildWhere(filter: ResourceFilter): { clause: string; params: SqliteValue[] } {
  const conditions = ["r.status = 'published'"];
  const params: SqliteValue[] = [];

  if (filter.categorySlug !== undefined) {
    conditions.push("c.slug = ?");
    params.push(filter.categorySlug);
  }

  if (filter.keyword !== undefined && filter.keyword !== "") {
    const pattern = `%${escapeLike(filter.keyword)}%`;
    conditions.push(`(r.title LIKE ? ESCAPE '\\' OR r.description LIKE ? ESCAPE '\\')`);
    params.push(pattern, pattern);
  }

  return { clause: conditions.join(" AND "), params };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function toSummary(row: ResourceRow): ResourceSummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    version: row.version,
    fileName: row.file_name,
    fileExt: row.file_ext,
    byteSize: row.byte_size,
    downloadCount: row.download_count,
    publishedAt: row.published_at,
  };
}
