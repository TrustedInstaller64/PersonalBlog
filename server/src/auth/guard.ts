import type { FastifyRequest } from "fastify";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { parseCookies } from "../http/cookies.ts";
import { forbidden, unauthorized } from "../http/errors.ts";
import { findSession } from "../repo/sessions.ts";
import { CSRF_HEADER, SESSION_COOKIE, hashToken, safeEqual } from "./tokens.ts";

export interface AuthContext {
  userId: number;
  username: string;
  csrfToken: string;
}

export function readSession(request: FastifyRequest, db: SqliteConnection): AuthContext | null {
  const token = parseCookies(request.headers.cookie).get(SESSION_COOKIE);
  if (token === undefined || token === "") {
    return null;
  }

  const session = findSession(db, hashToken(token));
  if (session === undefined) {
    return null;
  }
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    return null;
  }

  return {
    userId: session.user_id,
    username: session.username,
    csrfToken: session.csrf_token,
  };
}

export function requireAuth(request: FastifyRequest, db: SqliteConnection): AuthContext {
  const context = readSession(request, db);
  if (context === null) {
    throw unauthorized();
  }
  return context;
}

/**
 * 写操作的额外把关，三层各司其职：
 * SameSite=Lax 挡跨站表单，Origin 校验挡同站其他子域被入侵的情形，
 * 双提交令牌再兜一层。三者都很便宜，没有理由省。
 */
export function requireCsrf(
  request: FastifyRequest,
  context: AuthContext,
  config: ServerConfig,
): void {
  const origin = request.headers.origin;
  if (origin === undefined || !config.allowedOrigins.includes(origin)) {
    throw forbidden("bad_origin", "请求来源不被允许");
  }

  const header = request.headers[CSRF_HEADER];
  const token = Array.isArray(header) ? header[0] : header;
  if (token === undefined || token === "" || !safeEqual(token, context.csrfToken)) {
    throw forbidden("bad_csrf", "校验令牌无效");
  }
}
