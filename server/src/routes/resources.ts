import { buildPage, resolvePaging } from "@trustedinstaller/shared";
import type { FastifyInstance } from "fastify";
import { createReadStream } from "node:fs";
import { resolve } from "node:path";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { notFound } from "../http/errors.ts";
import { contentDisposition } from "../http/files.ts";
import { listResourceCategories } from "../repo/categories.ts";
import {
  countResources,
  findResourceFile,
  incrementDownloadCount,
  listResources,
} from "../repo/resources.ts";

export interface ResourceRouteDeps {
  db: SqliteConnection;
  config: ServerConfig;
}

export function registerResourceRoutes(
  app: FastifyInstance,
  { db, config }: ResourceRouteDeps,
): void {
  app.get("/api/resources", (request) => {
    const query = request.query as Record<string, string | undefined>;
    const paging = resolvePaging(query.page, query.pageSize);
    const filter = { categorySlug: query.category, keyword: query.q };

    const total = countResources(db, filter);
    const items = listResources(db, filter, paging.pageSize, paging.offset);
    return buildPage(items, total, paging);
  });

  app.get("/api/resource-categories", () => listResourceCategories(db));

  app.get("/api/resources/:slug/download", (request, reply) => {
    const { slug } = request.params as { slug: string };
    const file = findResourceFile(db, slug);
    if (file === undefined) {
      throw notFound("资源不存在");
    }

    incrementDownloadCount(db, file.id);

    // 文件在容器内网直接由 Node 发，不经过 Web 层转发
    reply
      .header("Content-Type", file.mimeType)
      .header("Content-Length", String(file.byteSize))
      .header("Content-Disposition", contentDisposition(file.fileName))
      .send(createReadStream(resolve(config.uploadsDir, file.filePath)));
  });
}
