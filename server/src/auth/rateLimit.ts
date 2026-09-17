import type { SqliteConnection } from "../db/driver.ts";

const WINDOW_MINUTES = 15;
const MAX_FAILURES = 10;
const RETENTION_HOURS = 24;

/** IPv4 按 /24、IPv6 按 /64 聚合 */
const IPV4_PREFIX_OCTETS = 3;
const IPV6_PREFIX_GROUPS = 4;

export interface LockoutState {
  locked: boolean;
  retryAfterSeconds: number;
}

/**
 * 把源地址折成网段，限流按它计数。
 *
 * 按单个地址计数挡不住轮换源地址的人——渗透测试里用 110 个别名 IP 连打，
 * 一次 429 都没触发。IPv6 那边更要紧：运营商给住宅用户的是一整个 /64，
 * 不聚合等于有 2⁶⁴ 个地址可以轮换。
 *
 * 几种形态都要照顾到，尤其不能把同一个来源算成两个键（那等于额度翻倍）：
 *   - `1.2.3.4`         → `1.2.3`
 *   - `::ffff:1.2.3.4`  → `1.2.3`（IPv4-mapped，与上一条同键）
 *   - `2001:db8::1`     → `2001:db8:0:0`
 *   - 认不出来的         → 原样返回
 *
 * 最后一条是有意的：宁可退化成按单个地址计数，也不能把不相干的人算进同一个
 * 网段里一起关起来。
 */
export function ipPrefix(ip: string): string {
  const bare = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;

  if (!bare.includes(":")) {
    const octets = bare.split(".");
    return octets.length === 4 ? octets.slice(0, IPV4_PREFIX_OCTETS).join(".") : bare;
  }

  const groups = expandIpv6(bare);
  if (groups === null) {
    return bare;
  }
  // 去掉前导零再拼，免得 2001:0db8:: 与 2001:db8:: 被当成两个网段
  return groups
    .slice(0, IPV6_PREFIX_GROUPS)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(":");
}

/** 把 `::` 简写展开成完整八组；格式不对返回 null */
function expandIpv6(address: string): string[] | null {
  const parts = address.split("::");
  if (parts.length > 2) {
    return null;
  }

  const head = splitGroups(parts[0]);
  const tail = parts.length === 2 ? splitGroups(parts[1]) : [];
  if (head === null || tail === null) {
    return null;
  }
  if (parts.length === 1 && head.length !== 8) {
    return null;
  }

  const missing = 8 - head.length - tail.length;
  if (missing < 0) {
    return null;
  }

  const zeros = Array.from({ length: missing }, () => "0");
  return [...head, ...zeros, ...tail];
}

function splitGroups(segment: string | undefined): string[] | null {
  if (segment === undefined || segment === "") {
    return [];
  }
  const groups = segment.split(":");
  return groups.every((group) => /^[0-9a-f]{1,4}$/.test(group)) ? groups : null;
}

/**
 * 失败次数记在库里而不是内存里：进程重启不该把计数清零，
 * 那正是攻击者想要的效果。
 *
 * 计数按网段而不是单个地址，理由见 ipPrefix。
 */
export function checkLockout(db: SqliteConnection, ip: string, now: Date): LockoutState {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60 * 1000).toISOString();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS failures, MAX(attempted_at) AS latest
       FROM login_attempt
       WHERE ip_prefix = ? AND attempted_at >= ? AND succeeded = 0`,
    )
    .get<{ failures: number; latest: string | null }>(ipPrefix(ip), since);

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
    `INSERT INTO login_attempt (ip, ip_prefix, username, attempted_at, succeeded)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(ip, ipPrefix(ip), username, now.toISOString(), succeeded ? 1 : 0);
}

export function pruneAttempts(db: SqliteConnection, now: Date): void {
  const before = new Date(now.getTime() - RETENTION_HOURS * 60 * 60 * 1000).toISOString();
  db.prepare("DELETE FROM login_attempt WHERE attempted_at < ?").run(before);
}
