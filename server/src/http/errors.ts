/**
 * 带状态码与机器可读 code 的错误。code 是稳定的，前端据此分支；
 * message 面向人，可以随时改措辞。
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function badRequest(message: string): ApiError {
  return new ApiError(400, "bad_request", message);
}

export function unauthorized(message = "需要先登录"): ApiError {
  return new ApiError(401, "unauthorized", message);
}

export function forbidden(code: string, message: string): ApiError {
  return new ApiError(403, code, message);
}

export function notFound(message = "内容不存在"): ApiError {
  return new ApiError(404, "not_found", message);
}

export function payloadTooLarge(message: string): ApiError {
  return new ApiError(413, "payload_too_large", message);
}

export function unsupportedMedia(message: string): ApiError {
  return new ApiError(415, "unsupported_media_type", message);
}
