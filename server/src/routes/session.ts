import type { FastifyInstance } from "fastify";
import { readSession, requireAuth, requireCsrf } from "../auth/guard.ts";
import { burnPasswordTime, verifyPassword } from "../auth/password.ts";
import { checkLockout, pruneAttempts, recordAttempt } from "../auth/rateLimit.ts";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createToken,
  expiryFrom,
  hashToken,
} from "../auth/tokens.ts";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { parseCookies, serializeCookie } from "../http/cookies.ts";
import { ApiError, badRequest } from "../http/errors.ts";
import { FAILURE_DELAY_MS, delay } from "../http/timing.ts";
import { createSession, deleteExpired, deleteSession } from "../repo/sessions.ts";
import { findUserByName, touchLastLogin } from "../repo/users.ts";

export interface SessionRouteDeps {
  db: SqliteConnection;
  config: ServerConfig;
}

export function registerSessionRoutes(app: FastifyInstance, { db, config }: SessionRouteDeps): void {
  app.post("/api/session", async (request, reply) => {
    const body = request.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (username === "" || password === "") {
      throw badRequest("用户名和密码都不能为空");
    }

    const now = new Date();
    const ip = request.ip;

    const lockout = checkLockout(db, ip, now);
    if (lockout.locked) {
      reply.header("Retry-After", String(lockout.retryAfterSeconds));
      throw new ApiError(429, "rate_limited", "尝试过于频繁，请稍后再试");
    }

    const user = findUserByName(db, username);
    if (user === undefined) {
      // 账号不存在时也付出同等的 scrypt 开销，否则这条分支快一大截，
      // 响应时间本身就告诉对方"这个用户名没注册"
      await burnPasswordTime(password);
    }
    const passed = user !== undefined && (await verifyPassword(password, user.password_hash));

    recordAttempt(db, ip, username, passed, now);
    pruneAttempts(db, now);

    if (!passed || user === undefined) {
      await delay(FAILURE_DELAY_MS);
      throw new ApiError(401, "invalid_credentials", "用户名或密码不正确");
    }

    deleteExpired(db, now.toISOString());
    touchLastLogin(db, user.id, now.toISOString());

    const token = createToken();
    const csrfToken = createToken();
    createSession(db, {
      userId: user.id,
      tokenHash: hashToken(token),
      csrfToken,
      expiresAt: expiryFrom(now),
      ip,
      userAgent: request.headers["user-agent"] ?? null,
    });

    reply.header("Set-Cookie", sessionCookie(token, config, SESSION_TTL_SECONDS));
    return { username: user.username, csrfToken };
  });

  app.get("/api/session", (request) => {
    const context = readSession(request, db);
    return context === null ? null : { username: context.username, csrfToken: context.csrfToken };
  });

  app.delete("/api/session", (request, reply) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const token = parseCookies(request.headers.cookie).get(SESSION_COOKIE);
    if (token !== undefined) {
      deleteSession(db, hashToken(token));
    }

    reply.header("Set-Cookie", sessionCookie("", config, 0));
    return { ok: true };
  });
}

function sessionCookie(value: string, config: ServerConfig, maxAgeSeconds: number): string {
  return serializeCookie(SESSION_COOKIE, value, {
    maxAgeSeconds,
    domain: config.cookieDomain,
    secure: config.cookieSecure,
    httpOnly: true,
    sameSite: "Lax",
  });
}
