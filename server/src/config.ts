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

export interface HoneypotConfig {
  host: string;
  port: number;
  logLevel: string;
  /** 蜜罐自己的库，与站点主库在物理上分开 */
  databasePath: string;
}

/**
 * 蜜罐是独立进程、独立容器，只是共用同一个镜像，配置因此单独加载：
 * 它不需要上传目录、Cookie 域、来源白名单这些东西。
 */
export function loadHoneypotConfig(env: NodeJS.ProcessEnv = process.env): HoneypotConfig {
  return {
    host: env.HOST ?? "127.0.0.1",
    port: toPositiveInt(env.PORT, 8080),
    logLevel: env.LOG_LEVEL ?? "info",
    databasePath: env.HONEYPOT_DB ?? "data/honeypot.db",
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
