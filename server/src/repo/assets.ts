import type { SqliteConnection } from "../db/driver.ts";

export interface AssetRow {
  id: number;
  path: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export function insertAsset(
  db: SqliteConnection,
  input: { path: string; mimeType: string; byteSize: number; sha256: string },
): void {
  // 图片按内容寻址，同一张图传两次只占一份，这里忽略重复插入
  db.prepare(
    `INSERT OR IGNORE INTO asset (path, mime_type, byte_size, sha256)
     VALUES (?, ?, ?, ?)`,
  ).run(input.path, input.mimeType, input.byteSize, input.sha256);
}

export function listRecentAssets(db: SqliteConnection, limit: number): AssetRow[] {
  return db
    .prepare(
      `SELECT id, path, mime_type, byte_size, created_at
       FROM asset
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all<{
      id: number;
      path: string;
      mime_type: string;
      byte_size: number;
      created_at: string;
    }>(limit)
    .map((row) => ({
      id: row.id,
      path: row.path,
      mimeType: row.mime_type,
      byteSize: row.byte_size,
      createdAt: row.created_at,
    }));
}
