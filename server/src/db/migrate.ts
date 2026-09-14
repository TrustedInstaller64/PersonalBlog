import { readdirSync, readFileSync } from "node:fs";
import type { SqliteConnection } from "./driver.ts";

const MIGRATIONS_DIR = new URL("./migrations/", import.meta.url);

/**
 * 按文件名顺序执行尚未应用的迁移，每条迁移各自一个事务。
 *
 * 不提供回滚脚本：写错了就再补一条修正迁移。成对的 up/down 脚本
 * 在真实项目里几乎从没被执行过，维护它只是额外的出错面。
 */
export function migrate(db: SqliteConnection): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_version (
    version    TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);

  const applied = new Set(
    db
      .prepare("SELECT version FROM schema_version")
      .all<{ version: string }>()
      .map((row) => row.version),
  );

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const executed: string[] = [];
  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    if (applied.has(version)) {
      continue;
    }

    const sql = readFileSync(new URL(file, MIGRATIONS_DIR), "utf8");
    db.exec("BEGIN");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_version (version, applied_at) VALUES (?, ?)").run(
        version,
        new Date().toISOString(),
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw new Error(`迁移 ${file} 执行失败`, { cause: error });
    }
    executed.push(version);
  }

  return executed;
}
