import type { FastifyInstance } from "fastify";
import { burnPasswordTime } from "../auth/password.ts";
import { checkLockout, pruneAttempts, recordAttempt } from "../auth/rateLimit.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { ApiError, badRequest } from "../http/errors.ts";
import { FAILURE_DELAY_MS, delay } from "../http/timing.ts";
import { recordHit } from "../repo/honeypot.ts";

export interface HoneypotRouteDeps {
  db: SqliteConnection;
}

/**
 * 诱饵登录接口。前端的 /admin 页面长得和真后台的登录页一模一样，
 * 提交落到这里；这个接口永远不会放行，只负责记录。
 *
 * 为什么不复用它真正的 /api/session：那个接口凭据正确时会真的发会话，
 * 蜜罐就白做了。
 *
 * 代价是失败响应必须和真接口逐项对齐——状态码、错误码、文案、那 250ms
 * 固定延迟、以及连错十次后的 429。差任何一项，稍有经验的人打开开发者
 * 工具就能认出这是假的。改 /api/session 时记得回来同步这里。
 */
export function registerHoneypotRoutes(app: FastifyInstance, { db }: HoneypotRouteDeps): void {
  app.post("/api/admin/session", async (request, reply) => {
    const body = request.body as { username?: unknown; password?: unknown } | undefined;
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    const now = new Date();
    const ip = request.ip;

    // 先记录再校验：空用户名同样是情报，说明对方在盲试
    recordHit(
      db,
      {
        ip,
        username,
        password,
        userAgent: readHeader(request.headers["user-agent"]),
        referer: readHeader(request.headers.referer),
        path: request.url,
      },
      now,
    );
    request.log.warn({ ip, username }, "蜜罐被触发");

    if (username === "" || password === "") {
      throw badRequest("用户名和密码都不能为空");
    }

    const lockout = checkLockout(db, ip, now);
    if (lockout.locked) {
      reply.header("Retry-After", String(lockout.retryAfterSeconds));
      throw new ApiError(429, "rate_limited", "尝试过于频繁，请稍后再试");
    }

    // 记进同一张失败表：行为与真接口一致，顺带让拿蜜罐撞库的人
    // 把自己的 IP 也送进真接口的锁定名单。
    recordAttempt(db, ip, username, false, now);
    pruneAttempts(db, now);

    // 真接口在返回前会做一次 scrypt，这里也得做——不做的话诱饵会快上
    // 几十毫秒，掐表就能认出是假的。顺序也要一致：先算，再等，再回。
    await burnPasswordTime(password);
    await delay(FAILURE_DELAY_MS);
    throw new ApiError(401, "invalid_credentials", "用户名或密码不正确");
  });

  // 真后台的会话查询在 /api/session，这个镜像路径一并拒掉，
  // 免得对方用 GET 探出「这个前缀下只有 POST 是有意义的」
  app.get("/api/admin/session", () => null);
}

function readHeader(value: string | string[] | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}
