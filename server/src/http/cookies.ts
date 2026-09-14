export interface CookieOptions {
  maxAgeSeconds?: number;
  domain?: string;
  path?: string;
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: "Strict" | "Lax" | "None";
}

export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  if (header === undefined) {
    return cookies;
  }

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name !== "") {
      cookies.set(name, decodeURIComponent(value));
    }
  }

  return cookies;
}

/** 自己写而不是引 @fastify/cookie：序列化规则就这几条，没必要多一个依赖 */
export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path ?? "/"}`];

  if (options.maxAgeSeconds !== undefined) {
    parts.push(`Max-Age=${Math.floor(options.maxAgeSeconds)}`);
  }
  if (options.domain !== undefined && options.domain !== "") {
    parts.push(`Domain=${options.domain}`);
  }

  // HttpOnly 默认打开，要前端读的 CSRF 令牌才显式关掉
  if (options.httpOnly !== false) {
    parts.push("HttpOnly");
  }
  if (options.secure === true) {
    parts.push("Secure");
  }
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);

  return parts.join("; ");
}
