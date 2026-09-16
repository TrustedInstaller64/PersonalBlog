import type { FastifyInstance } from "fastify";
import { ApiError } from "./errors.ts";

/**
 * 统一的错误响应格式与 404 兜底。
 *
 * 真接口进程和蜜罐进程共用这一份实现。诱饵的失败响应必须与真接口逐字节
 * 一致——各写一份、或者哪天只改了一边，这种差别一旦被看出来，蜜罐就废了。
 */
export function installErrorHandling(app: FastifyInstance): void {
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
