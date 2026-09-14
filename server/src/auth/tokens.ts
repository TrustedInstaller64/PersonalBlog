import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "ti_session";

// CSRF 令牌随登录响应返回、由前端带在请求头上，不落 Cookie，
// 因此不需要一个非 HttpOnly 的 Cookie 去暴露它
export const CSRF_HEADER = "x-csrf-token";

export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export function createToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * 库里只存令牌的 sha256。数据库被读走也不等于会话被拿走，
 * 而会话令牌本身熵足够高，不需要加盐慢哈希。
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** timingSafeEqual 在长度不等时会抛异常，所以先比长度 */
export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function expiryFrom(now: Date): string {
  return new Date(now.getTime() + SESSION_TTL_SECONDS * 1000).toISOString();
}
