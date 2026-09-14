import type { SqliteConnection } from "../db/driver.ts";

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 10;
const RETENTION_HOURS = 24;

export interface LockoutState {
  locked: boolean;
  retryAfterSeconds: number;
}

/**
 * 失败次数记在库里而不是内存里：进程重启不该把计数清零，
 * 那正是攻击者想要的效果。
 */
export function checkLockout(db: SqliteConnection, ip: string, now: Date): LockoutState {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60 * 1000).toISOString();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS failures, MAX(attempted_at) AS latest
       FROM login_attempt
       WHERE ip = ? AND attempted_at >= ? AND succeeded = 0`,
    )
    .get<{ failures: number; latest: string | null }>(ip, since);

  const failures = row?.failures ?? 0;
  if (failures < MAX_FAILURES) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  const latest = row?.latest ?? null;
  const unlockAt =
    (latest === null ? now.getTime() : new Date(latest).getTime()) + WINDOW_MINUTES * 60 * 1000;

  return {
    locked: true,
    retryAfterSeconds: Math.max(1, Math.ceil((unlockAt - now.getTime()) / 1000)),
  };
}

export function recordAttempt(
  db: SqliteConnection,
  ip: string,
  username: string | null,
  succeeded: boolean,
  now: Date,
): void {
  db.prepare(
    "INSERT INTO login_attempt (ip, username, attempted_at, succeeded) VALUES (?, ?, ?, ?)",
  ).run(ip, username, now.toISOString(), succeeded ? 1 : 0);
}

export function pruneAttempts(db: SqliteConnection, now: Date): void {
  const before = new Date(now.getTime() - RETENTION_HOURS * 60 * 60 * 1000).toISOString();
  db.prepare("DELETE FROM login_attempt WHERE attempted_at < ?").run(before);
}
