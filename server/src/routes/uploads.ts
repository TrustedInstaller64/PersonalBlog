import type { FastifyInstance } from "fastify";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import type { ServerConfig } from "../config.ts";
import { notFound } from "../http/errors.ts";

/**
 * 开发环境由 Node 直接发上传目录里的图片。
 *
 * 生产环境这一步交给 Web 层，请求根本到不了这里——留着它是为了让本地
 * 开发不必先装一整套反向代理。
 *
 * 只服务 images/：资源文件必须走下载接口，否则下载计数就漏了。
 */
export function registerUploadRoutes(
  app: FastifyInstance,
  { config }: { config: ServerConfig },
): void {
  app.get("/uploads/images/*", async (request, reply) => {
    const wildcard = (request.params as Record<string, string>)["*"] ?? "";
    const base = resolve(config.uploadsDir, "images");
    const target = resolve(base, wildcard);

    // 解析后的路径必须仍在图片目录内，否则 ../ 就能把整块磁盘读出去
    if (target !== base && !target.startsWith(base + sep)) {
      throw notFound();
    }

    const info = await stat(target).catch(() => null);
    if (info === null || !info.isFile()) {
      throw notFound();
    }

    // 图片按内容寻址，名字里带摘要，可以放心长缓存
    reply
      .header("Content-Type", contentTypeOf(target))
      .header("Content-Length", String(info.size))
      .header("Cache-Control", "public, max-age=31536000, immutable")
      .send(createReadStream(target));
  });
}

function contentTypeOf(path: string): string {
  switch (extname(path).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
      return "image/jpeg";
    case ".gif":
      return "image/gif";
    case ".webp":
      return "image/webp";
    default:
      return "application/octet-stream";
  }
}
