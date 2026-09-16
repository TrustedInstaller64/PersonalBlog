import type { SqliteConnection } from "../db/driver.ts";

/** 命中记录保留多久。再久也只是占地方，而且这些是别人的密码 */
const RETENTION_DAYS = 90;

/**
 * 蜜罐库只有这一张表，用不上迁移框架——建表语句写在这里，启动时执行，幂等。
 *
 * 这张表刻意留在蜜罐自己的库里：那个进程因此没有任何路径能读到文章、
 * 会话或管理员密码。
 */
export function ensureHoneypotSchema(db: SqliteConnection): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS honeypot_attempt (
      id         INTEGER PRIMARY KEY,
      ip         TEXT NOT NULL,
      username   TEXT,
      password   TEXT,
      user_agent TEXT,
      referer    TEXT,
      path       TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    )
  `);

  // 与主库同名同构，好让 auth/rateLimit.ts 那套原样复用。诱饵也得在连错
  // 十次后回 429——少了这一步，掐表或者写个脚本一测就知道是假的。
  // 两边各记各的：撞蜜罐不再连带锁掉真接口，这是拆分付出的代价。
  db.exec(`
    CREATE TABLE IF NOT EXISTS login_attempt (
      id           INTEGER PRIMARY KEY,
      ip           TEXT NOT NULL,
      username     TEXT,
      attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
      succeeded    INTEGER NOT NULL DEFAULT 0
    )
  `);

  db.exec("CREATE INDEX IF NOT EXISTS honeypot_attempt_time_idx ON honeypot_attempt (created_at)");
  db.exec("CREATE INDEX IF NOT EXISTS honeypot_attempt_ip_idx ON honeypot_attempt (ip, created_at)");
  db.exec("CREATE INDEX IF NOT EXISTS login_attempt_ip_idx ON login_attempt (ip, attempted_at)");
}

export interface HoneypotHit {
  ip: string;
  username: string;
  password: string;
  userAgent: string | null;
  referer: string | null;
  path: string;
}

export interface HoneypotRow {
  id: number;
  ip: string;
  username: string | null;
  password: string | null;
  user_agent: string | null;
  referer: string | null;
  path: string;
  created_at: string;
}

export function recordHit(db: SqliteConnection, hit: HoneypotHit, now: Date): void {
  db.prepare(
    `INSERT INTO honeypot_attempt (ip, username, password, user_agent, referer, path, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    hit.ip,
    hit.username,
    hit.password,
    hit.userAgent,
    hit.referer,
    hit.path,
    now.toISOString(),
  );

  // 顺手清理。蜜罐平时没流量，这条 DELETE 走索引、命中零行，代价可以忽略；
  // 真被扫的时候它正好把旧记录压掉，免得表被灌爆。
  const before = new Date(now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare("DELETE FROM honeypot_attempt WHERE created_at < ?").run(before);
}

export function listHits(db: SqliteConnection, limit: number): HoneypotRow[] {
  return db
    .prepare("SELECT * FROM honeypot_attempt ORDER BY id DESC LIMIT ?")
    .all<HoneypotRow>(limit);
}

export interface HoneypotSummary {
  total: number;
  since: string | null;
  distinctIps: number;
}

export function summarize(db: SqliteConnection): HoneypotSummary {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS total,
              MIN(created_at) AS since,
              COUNT(DISTINCT ip) AS distinctIps
       FROM honeypot_attempt`,
    )
    .get<{ total: number; since: string | null; distinctIps: number }>();

  return {
    total: row?.total ?? 0,
    since: row?.since ?? null,
    distinctIps: row?.distinctIps ?? 0,
  };
}
