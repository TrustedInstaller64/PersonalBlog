import type { ApiErrorBody } from "@trustedinstaller/shared";

/**
 * 所有网络请求都从这里出去，组件不直接碰 fetch。
 *
 * 前端与接口同源：线上由 Web 层把 /api 反代到服务进程，开发期走 Vite 的
 * proxy，因此不需要任何跨域配置，路径一律用相对形式。
 */

/**
 * CSRF 令牌由登录响应给出，存在模块作用域里。
 * 刷新页面后登录态还在 Cookie 里，令牌要用 GET /api/session 重新取一次。
 */
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw await toError(response);
  }

  return (await response.json()) as T;
}

export async function sendJson<T>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...csrfHeaders(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw await toError(response);
  }

  return (await response.json()) as T;
}

/** multipart 交给浏览器自己定边界，不要手动设 Content-Type */
export async function sendForm<T>(path: string, form: FormData): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { Accept: "application/json", ...csrfHeaders() },
    body: form,
  });

  if (!response.ok) {
    throw await toError(response);
  }

  return (await response.json()) as T;
}

/**
 * 裸字节流上传。用 XMLHttpRequest 而不是 fetch，因为只有它能给出
 * 上传进度——几百兆的资源文件没有进度条会让人以为卡死了。
 */
export function sendBytes<T>(
  path: string,
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", path);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.setRequestHeader("Accept", "application/json");
    if (csrfToken !== null) {
      request.setRequestHeader("x-csrf-token", csrfToken);
    }

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total);
      }
    });

    request.addEventListener("load", () => {
      if (request.status >= 200 && request.status < 300) {
        resolve(JSON.parse(request.responseText) as T);
        return;
      }
      reject(new Error(errorTextOf(request)));
    });

    request.addEventListener("error", () => reject(new Error("网络中断，上传失败")));
    request.addEventListener("abort", () => reject(new Error("上传已取消")));

    request.send(file);
  });
}

export function toQueryString(query: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      params.set(key, value);
    }
  }
  const text = params.toString();
  return text === "" ? "" : `?${text}`;
}

function csrfHeaders(): Record<string, string> {
  return csrfToken === null ? {} : { "x-csrf-token": csrfToken };
}

async function toError(response: Response): Promise<Error> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (typeof body.error?.message === "string") {
      return new Error(body.error.message);
    }
  } catch {
    /* 响应不是 JSON，退回状态码描述 */
  }
  return new Error(`请求失败（HTTP ${response.status}）`);
}

function errorTextOf(request: XMLHttpRequest): string {
  try {
    const body = JSON.parse(request.responseText) as ApiErrorBody;
    if (typeof body.error?.message === "string") {
      return body.error.message;
    }
  } catch {
    /* 同上 */
  }
  return `上传失败（HTTP ${request.status}）`;
}
