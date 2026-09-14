import type { AdminResourceSummary, ResourceStatus } from "@trustedinstaller/shared";
import type { SqliteConnection } from "../db/driver.ts";

/** 落库前的形状：slug 已经定好，不再有可选项 */
export interface ResourceMetaInput {
  slug: string;
  title: string;
  description: string;
  categoryId: number | null;
  version: string | null;
  fileName: string;
}

export function listResourcesForAdmin(db: SqliteConnection): AdminResourceSummary[] {
  return db
    .prepare(
      `SELECT id, slug, title, description, category_id, version, file_name, file_ext,
              byte_size, download_count, status, published_at
       FROM resource
       ORDER BY COALESCE(published_at, created_at) DESC, id DESC`,
    )
    .all<{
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
      status: ResourceStatus;
      published_at: string | null;
    }>()
    .map((row) => ({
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
      status: row.status,
      publishedAt: row.published_at,
    }));
}

/**
 * 先建草稿行拿到 id，再把文件传上来。
 *
 * 拆成两步是为了让大文件走裸字节流，服务端可以纯流式落盘；
 * 若合成一步就得引入 multipart 解析，还得把整个文件读进内存。
 * 文件没传完之前资源停在 draft，前台看不到，是个干净的状态机。
 */
export function createResourceDraft(
  db: SqliteConnection,
  input: ResourceMetaInput,
): number {
  return db
    .prepare(
      `INSERT INTO resource (slug, title, description, category_id, version,
                             file_name, file_path, file_ext, mime_type, byte_size, sha256, status)
       VALUES (?, ?, ?, ?, ?, ?, '', '', '', 0, '', 'draft')`,
    )
    .run(
      input.slug,
      input.title,
      input.description,
      input.categoryId,
      input.version,
      input.fileName,
    ).lastInsertRowid;
}

export function attachResourceFile(
  db: SqliteConnection,
  id: number,
  file: { filePath: string; fileExt: string; mimeType: string; byteSize: number; sha256: string },
  publishedAt: string,
): void {
  db.prepare(
    `UPDATE resource
     SET file_path = ?, file_ext = ?, mime_type = ?, byte_size = ?, sha256 = ?,
         status = 'published', published_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    file.filePath,
    file.fileExt,
    file.mimeType,
    file.byteSize,
    file.sha256,
    publishedAt,
    new Date().toISOString(),
    id,
  );
}

export function updateResourceMeta(
  db: SqliteConnection,
  id: number,
  input: ResourceMetaInput,
): void {
  db.prepare(
    `UPDATE resource
     SET slug = ?, title = ?, description = ?, category_id = ?, version = ?,
         file_name = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    input.slug,
    input.title,
    input.description,
    input.categoryId,
    input.version,
    input.fileName,
    new Date().toISOString(),
    id,
  );
}

export interface ResourceForUpload {
  id: number;
  slug: string;
  fileName: string;
  /** 已经传过文件的资源，重传时要清掉旧的那一份 */
  filePath: string;
}

export function findResourceForUpload(
  db: SqliteConnection,
  id: number,
): ResourceForUpload | undefined {
  return db
    .prepare(
      "SELECT id, slug, file_name AS fileName, file_path AS filePath FROM resource WHERE id = ?",
    )
    .get<ResourceForUpload>(id);
}

export function deleteResource(db: SqliteConnection, id: number): void {
  db.prepare("DELETE FROM resource WHERE id = ?").run(id);
}

export function resourceSlugTaken(db: SqliteConnection, slug: string, exceptId?: number): boolean {
  const row = db
    .prepare("SELECT id FROM resource WHERE slug = ? AND id <> ?")
    .get<{ id: number }>(slug, exceptId ?? -1);
  return row !== undefined;
}
