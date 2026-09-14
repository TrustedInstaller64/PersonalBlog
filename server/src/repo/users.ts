import type { SqliteConnection } from "../db/driver.ts";

export interface UserRow {
  id: number;
  username: string;
  password_hash: string;
}

export function countUsers(db: SqliteConnection): number {
  const row = db.prepare("SELECT COUNT(*) AS total FROM user").get<{ total: number }>();
  return row?.total ?? 0;
}

export function findUserByName(db: SqliteConnection, username: string): UserRow | undefined {
  return db
    .prepare("SELECT id, username, password_hash FROM user WHERE username = ?")
    .get<UserRow>(username);
}

export function createUser(db: SqliteConnection, username: string, passwordHash: string): number {
  return db
    .prepare("INSERT INTO user (username, password_hash) VALUES (?, ?)")
    .run(username, passwordHash).lastInsertRowid;
}

export function updatePassword(db: SqliteConnection, userId: number, passwordHash: string): void {
  db.prepare("UPDATE user SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
}

export function touchLastLogin(db: SqliteConnection, userId: number, at: string): void {
  db.prepare("UPDATE user SET last_login_at = ? WHERE id = ?").run(at, userId);
}
