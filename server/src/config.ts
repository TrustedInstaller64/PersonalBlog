const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://downloads.localhost:5173",
  "https://main.trustedinstaller.top",
  "https://downloads.trustedinstaller.top",
].join(",");

export interface ServerConfig {
  host: string;
  port: number;
  logLevel: string;
  databasePath: string;
  uploadsDir: string;
  /** 会话 Cookie 的作用域。开发期留空，只对当前主机生效。 */
  cookieDomain: string | undefined;
  /** 本地 http 调试要关掉，线上必须是 true */
  cookieSecure: boolean;
  /** 允许的请求来源，CSRF 校验用 */
  allowedOrigins: string[];
  /** 上传体积上限 */
  maxImageBytes: number;
  maxResourceBytes: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    host: env.HOST ?? "127.0.0.1",
    port: toPositiveInt(env.PORT, 8787),
    logLevel: env.LOG_LEVEL ?? "info",
    databasePath: env.DATABASE_PATH ?? "data/blog.db",
    uploadsDir: env.UPLOADS_DIR ?? "data/uploads",
    cookieDomain: emptyToUndefined(env.COOKIE_DOMAIN),
    cookieSecure: env.COOKIE_SECURE !== "false",
    allowedOrigins: (env.ALLOWED_ORIGINS ?? DEFAULT_ORIGINS)
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ""),
    maxImageBytes: toPositiveInt(env.MAX_IMAGE_BYTES, 8 * 1024 * 1024),
    maxResourceBytes: toPositiveInt(env.MAX_RESOURCE_BYTES, 512 * 1024 * 1024),
  };
}

function toPositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function emptyToUndefined(raw: string | undefined): string | undefined {
  return raw === undefined || raw.trim() === "" ? undefined : raw.trim();
}
