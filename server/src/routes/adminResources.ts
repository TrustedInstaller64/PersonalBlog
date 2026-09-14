import type { FastifyInstance } from "fastify";
import { mkdir, rename, unlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { requireAuth, requireCsrf } from "../auth/guard.ts";
import type { ServerConfig } from "../config.ts";
import type { SqliteConnection } from "../db/driver.ts";
import { badRequest, notFound, payloadTooLarge } from "../http/errors.ts";
import { optionalString, optionalText, readId, requireId, requireString } from "../http/validate.ts";
import {
  attachResourceFile,
  createResourceDraft,
  deleteResource,
  findResourceForUpload,
  listResourcesForAdmin,
  resourceSlugTaken,
  updateResourceMeta,
  type ResourceMetaInput,
} from "../repo/adminResources.ts";
import { extensionOf, mimeForExtension } from "../uploads/mime.ts";
import { UploadTooLargeError, receiveToTemp } from "../uploads/receive.ts";
import { slugify } from "../utils/slug.ts";

export interface AdminResourceRouteDeps {
  db: SqliteConnection;
  config: ServerConfig;
}

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 1000;
const MAX_FILE_NAME = 200;

export function registerAdminResourceRoutes(
  app: FastifyInstance,
  { db, config }: AdminResourceRouteDeps,
): void {
  app.get("/api/admin/resources", (request) => {
    requireAuth(request, db);
    return { items: listResourcesForAdmin(db) };
  });

  app.post("/api/admin/resources", (request, reply) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const input = readMeta(request.body, undefined);
    const id = createResourceDraft(db, input);
    reply.code(201);
    return { id, slug: input.slug };
  });

  app.put("/api/admin/resources/:id", (request) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const id = readId((request.params as { id: string }).id);
    const input = readMeta(request.body, id);
    updateResourceMeta(db, id, input);
    return { id, slug: input.slug };
  });

  /**
   * 文件走裸字节流而不是 multipart：全程流式落盘，内存占用与文件大小无关，
   * 也就不需要解析器。大小与摘要都由服务端自己算，不信 Content-Length。
   */
  app.put("/api/admin/resources/:id/file", async (request) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const id = readId((request.params as { id: string }).id);
    const resource = findResourceForUpload(db, id);
    if (resource === undefined) {
      throw notFound("资源不存在");
    }
    if (resource.slug === "") {
      throw badRequest("请先填写资源信息再上传文件");
    }

    const extension = extensionOf(resource.fileName);
    const relativePath = join("files", resource.slug, `content.${extension}`);
    const finalPath = resolve(config.uploadsDir, relativePath);
    const tempPath = `${finalPath}.part`;

    let received: { byteSize: number; sha256: string };
    try {
      received = await receiveToTemp(request.raw, tempPath, config.maxResourceBytes);
    } catch (error) {
      if (error instanceof UploadTooLargeError) {
        throw payloadTooLarge(`文件超过上限（${megabytes(config.maxResourceBytes)}）`);
      }
      throw error;
    }

    await mkdir(dirname(finalPath), { recursive: true });
    await rename(tempPath, finalPath);

    // 重传时清掉旧文件，免得磁盘上留下永远不会被引用的副本
    if (resource.filePath !== "" && resource.filePath !== relativePath) {
      await unlink(resolve(config.uploadsDir, resource.filePath)).catch(() => undefined);
    }

    const publishedAt = new Date().toISOString();
    attachResourceFile(
      db,
      id,
      {
        filePath: relativePath,
        fileExt: extension,
        mimeType: mimeForExtension(extension),
        byteSize: received.byteSize,
        sha256: received.sha256,
      },
      publishedAt,
    );

    return { id, byteSize: received.byteSize, sha256: received.sha256, publishedAt };
  });

  app.delete("/api/admin/resources/:id", async (request) => {
    const context = requireAuth(request, db);
    requireCsrf(request, context, config);

    const id = readId((request.params as { id: string }).id);
    const resource = findResourceForUpload(db, id);
    if (resource === undefined) {
      throw notFound("资源不存在");
    }

    deleteResource(db, id);
    if (resource.filePath !== "") {
      await unlink(resolve(config.uploadsDir, resource.filePath)).catch(() => undefined);
    }

    return { ok: true };
  });

  function readMeta(body: unknown, id: number | undefined): ResourceMetaInput {
    const data = (body ?? {}) as Record<string, unknown>;

    const title = requireString(data.title, "标题", MAX_TITLE);
    const slug = optionalString(data.slug, "地址", 120) ?? slugify(title);
    if (slug === "") {
      throw badRequest("地址不能为空");
    }
    if (resourceSlugTaken(db, slug, id)) {
      throw badRequest("这个地址已经被别的资源用了");
    }

    return {
      slug,
      title,
      description: optionalText(data.description, "描述", MAX_DESCRIPTION).trim(),
      categoryId:
        data.categoryId === null || data.categoryId === undefined
          ? null
          : requireId(data.categoryId, "分类"),
      version: optionalString(data.version, "版本", 40),
      fileName: requireString(data.fileName, "文件名", MAX_FILE_NAME),
    };
  }
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}
