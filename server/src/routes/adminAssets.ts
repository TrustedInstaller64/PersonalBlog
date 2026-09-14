import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { requireAuth, requireCsrf } from "../auth/guard.ts";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { badRequest, payloadTooLarge, unsupportedMedia } from "../http/errors.ts";
import { insertAsset, listRecentAssets } from "../repo/assets.ts";
import { SNIFF_BYTES, sniffImage } from "../uploads/sniff.ts";

export interface AdminAssetRouteDeps {
  db: SqliteConnection;
  config: ServerConfig;
}

const RECENT_LIMIT = 60;
/** multipart 的分隔符与头部开销，预检时给它留一点余量 */
const MULTIPART_OVERHEAD = 8 * 1024;

export function registerAdminAssetRoutes(
  app: FastifyInstance,
  { db, config }: AdminAssetRouteDeps,
): void {
  app.get("/api/admin/assets", (request) => {
    requireAuth(request, db);
    return { items: listRecentAssets(db, RECENT_LIMIT) };
  });

  app.post("/api/admin/assets", async (request, reply) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    // 先看长度再解析，超限的请求不必读进内存
    const declared = Number(request.headers["content-length"] ?? "");
    if (Number.isFinite(declared) && declared > config.maxImageBytes + MULTIPART_OVERHEAD) {
      throw payloadTooLarge(`图片超过上限（${megabytes(config.maxImageBytes)}）`);
    }

    const form = await readMultipart(request.raw, request.headers["content-type"]);
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw badRequest("没有收到文件");
    }
    if (file.size > config.maxImageBytes) {
      throw payloadTooLarge(`图片超过上限（${megabytes(config.maxImageBytes)}）`);
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // 类型按文件头判断：客户端给的 Content-Type 与扩展名都可以随便写
    const kind = sniffImage(buffer.subarray(0, SNIFF_BYTES));
    if (kind === null) {
      throw unsupportedMedia("只接受 PNG、JPEG、GIF 与 WebP，SVG 请先导出成位图");
    }

    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const now = new Date();
    const relativePath = join(
      "images",
      String(now.getFullYear()),
      String(now.getMonth() + 1).padStart(2, "0"),
      `${sha256.slice(0, 16)}.${kind.extension}`,
    );
    const finalPath = resolve(config.uploadsDir, relativePath);

    // 内容寻址：同一张图传两次只占一份，名字里带摘要也就能长缓存
    await mkdir(dirname(finalPath), { recursive: true });
    const tempPath = `${finalPath}.part`;
    await writeFile(tempPath, buffer);
    await rename(tempPath, finalPath);

    insertAsset(db, {
      path: `/${relativePath}`,
      mimeType: kind.mimeType,
      byteSize: buffer.length,
      sha256,
    });

    reply.code(201);
    return { path: `/uploads/${relativePath}`, byteSize: buffer.length, mimeType: kind.mimeType };
  });
}

/**
 * 用 Node 内置的 formData 解析 multipart，不引 @fastify/multipart。
 * 前提是体积受控——图片上限 8 MB，读进内存是安全的；
 * 大文件走资源上传那条裸字节流的路子。
 */
async function readMultipart(raw: Readable, contentType: string | undefined): Promise<FormData> {
  const request = new Request("http://internal/upload", {
    method: "POST",
    headers: { "content-type": contentType ?? "" },
    body: Readable.toWeb(raw) as ReadableStream,
    duplex: "half",
  });
  return request.formData();
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}
