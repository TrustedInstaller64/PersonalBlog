export type SqliteValue = string | number | bigint | null | Uint8Array;

export interface SqliteRunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface SqliteStatement {
  run(...params: SqliteValue[]): SqliteRunResult;
  get<T>(...params: SqliteValue[]): T | undefined;
  all<T>(...params: SqliteValue[]): T[];
}

/**
 * 数据库连接的最小端口。repo 层只依赖这个接口，不直接接触具体驱动的 API，
 * 将来若要换回 better-sqlite3，改动收敛在 open.ts 一个文件里。
 */
export interface SqliteConnection {
  prepare(sql: string): SqliteStatement;
  exec(sql: string): void;
  close(): void;
}
