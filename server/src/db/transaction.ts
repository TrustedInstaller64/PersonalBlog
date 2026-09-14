import type { SqliteConnection } from "./driver.ts";

/**
 * 把一组写操作包进事务。SQLite 支持事务性 DDL，中途出错整体回滚，
 * 不会留下写了一半的文章与标签关联。
 */
export function transaction<T>(db: SqliteConnection, work: () => T): T {
  db.exec("BEGIN");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
