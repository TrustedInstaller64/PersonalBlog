import type { SqliteConnection } from "../db/driver.ts";

export interface SessionRow {
  id: number;
  user_id: number;
  csrf_token: string;
  expires_at: string;
  username: string;
}

export function createSession(
  db: SqliteConnection,
  input: {
    userId: number;
    tokenHash: string;
    csrfToken: string;
    expiresAt: string;
    ip: string | null;
    userAgent: string | null;
  },
): void {
  db.prepare(
    `INSERT INTO session (user_id, token_hash, csrf_token, expires_at, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(input.userId, input.tokenHash, input.csrfToken, input.expiresAt, input.ip, input.userAgent);
}

export function findSession(db: SqliteConnection, tokenHash: string): SessionRow | undefined {
  return db
    .prepare(
      `SELECT s.id, s.user_id, s.csrf_token, s.expires_at, u.username
       FROM session s
       JOIN user u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get<SessionRow>(tokenHash);
}

export function deleteSession(db: SqliteConnection, tokenHash: string): void {
  db.prepare("DELETE FROM session WHERE token_hash = ?").run(tokenHash);
}

export function deleteSessionsOfUser(db: SqliteConnection, userId: number): void {
  db.prepare("DELETE FROM session WHERE user_id = ?").run(userId);
}

/** 顺手清掉过期会话，不必另设定时任务 */
export function deleteExpired(db: SqliteConnection, now: string): void {
  db.prepare("DELETE FROM session WHERE expires_at < ?").run(now);
}
