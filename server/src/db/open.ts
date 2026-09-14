import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { SqliteConnection, SqliteStatement } from "./driver.ts";

/**
 * 打开数据库并设好连接级 pragma。
 *
 * journal_mode 是写进文件头的持久设置，其余三项是连接级的，每次开连接都得重设。
 * busy_timeout 给到 5 秒，是为了让备份脚本与请求路径上的写入不至于互相报错。
 */
export function openDatabase(filePath: string): SqliteConnection {
  mkdirSync(dirname(filePath), { recursive: true });

  const db = new DatabaseSync(filePath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec("PRAGMA synchronous = NORMAL");

  return {
    prepare: (sql) => adapt(db.prepare(sql)),
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
}

function adapt(statement: StatementSync): SqliteStatement {
  return {
    run: (...params) => {
      const result = statement.run(...params);
      // node:sqlite 在超出安全整数范围时返回 bigint，本项目的自增主键不会走到那一步
      return {
        changes: Number(result.changes),
        lastInsertRowid: Number(result.lastInsertRowid),
      };
    },
    get: <T>(...params: Parameters<SqliteStatement["get"]>) =>
      statement.get(...params) as T | undefined,
    all: <T>(...params: Parameters<SqliteStatement["all"]>) => statement.all(...params) as T[],
  };
}
