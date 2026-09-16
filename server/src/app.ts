import Fastify, { type FastifyInstance } from "fastify";
import type { ServerConfig } from "./config.ts";
import type { SqliteConnection } from "./db/driver.ts";
import { installErrorHandling } from "./http/errorHandler.ts";
import { registerAdminArticleRoutes } from "./routes/adminArticles.ts";
import { registerAdminAssetRoutes } from "./routes/adminAssets.ts";
import { registerAdminResourceRoutes } from "./routes/adminResources.ts";
import { registerArticleRoutes } from "./routes/articles.ts";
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

  installErrorHandling(app);

  app.get("/api/health", () => {
    const row = db.prepare("SELECT 1 AS ok").get<{ ok: number }>();
    return { status: "ok", database: row?.ok === 1 };
  });

  registerArticleRoutes(app, { db });
  registerResourceRoutes(app, { db, config });

  registerSessionRoutes(app, { db, config });
  registerAdminArticleRoutes(app, { db, config });
  registerAdminResourceRoutes(app, { db, config });
  registerAdminAssetRoutes(app, { db, config });
  registerUploadRoutes(app, { config });

  return app;
}
