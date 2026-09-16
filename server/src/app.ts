import Fastify, { type FastifyInstance } from "fastify";
import type { ServerConfig } from "./config.ts";
import type { SqliteConnection } from "./db/driver.ts";
import { ApiError } from "./http/errors.ts";
import { registerAdminArticleRoutes } from "./routes/adminArticles.ts";
import { registerAdminAssetRoutes } from "./routes/adminAssets.ts";
import { registerAdminResourceRoutes } from "./routes/adminResources.ts";
import { registerArticleRoutes } from "./routes/articles.ts";
import { registerHoneypotRoutes } from "./routes/honeypot.ts";
import { registerResourceRoutes } from "./routes/resources.ts";
import { registerSessionRoutes } from "./routes/session.ts";
import { registerUploadRoutes } from "./routes/uploads.ts";

export interface AppDeps {
  config: ServerConfig;
  db: SqliteConnection;
}

/** 组装成实例但不监听端口，测试里可以直接 inject 调用 */
export function buildApp({ config, db }: AppDeps): FastifyInstance {
  const app = Fastify({
    logger: { level: config.logLevel },
    // 容器前面还有一层 Web 服务，不认代理头就拿不到真实客户端 IP
    trustProxy: true,
  });

  app.setErrorHandler((error: unknown, request, reply) => {
    if (error instanceof ApiError) {
      reply.code(error.status).send({ error: { code: error.code, message: error.message } });
      return;
    }

    // Fastify 自己抛的错（比如 JSON 解析失败）带 statusCode，按 4xx 原样返回
    const status = readStatusCode(error);
    if (status !== undefined && status < 500) {
      reply
        .code(status)
        .send({ error: { code: readErrorCode(error), message: readMessage(error) } });
      return;
    }

    request.log.error(error);
    reply.code(500).send({ error: { code: "internal_error", message: "服务器内部错误" } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: { code: "not_found", message: "接口不存在" } });
  });

  app.get("/api/health", () => {
    const row = db.prepare("SELECT 1 AS ok").get<{ ok: number }>();
    return { status: "ok", database: row?.ok === 1 };
  });

  registerArticleRoutes(app, { db });
  registerResourceRoutes(app, { db, config });

  registerSessionRoutes(app, { db, config });
  // 诱饵，不是后台的一部分：它挂在 /admin 下，与真后台的 /Servicemanager 无关
  registerHoneypotRoutes(app, { db });
  registerAdminArticleRoutes(app, { db, config });
  registerAdminResourceRoutes(app, { db, config });
  registerAdminAssetRoutes(app, { db, config });
  registerUploadRoutes(app, { config });

  return app;
}

function readStatusCode(error: unknown): number | undefined {
  if (!hasProperty(error, "statusCode")) {
    return undefined;
  }
  return typeof error.statusCode === "number" ? error.statusCode : undefined;
}

function readErrorCode(error: unknown): string {
  if (hasProperty(error, "code") && typeof error.code === "string") {
    return error.code;
  }
  return "bad_request";
}

function readMessage(error: unknown): string {
  return error instanceof Error ? error.message : "请求无法处理";
}

function hasProperty<K extends string>(
  value: unknown,
  key: K,
): value is Record<K, unknown> {
  return typeof value === "object" && value !== null && key in value;
}
