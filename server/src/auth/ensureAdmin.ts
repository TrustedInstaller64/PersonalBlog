import { randomBytes } from "node:crypto";
import type { FastifyBaseLogger } from "fastify";
import type { SqliteConnection } from "../db/driver.ts";
import { countUsers, createUser } from "../repo/users.ts";
import { hashPassword } from "./password.ts";

const MIN_PASSWORD_LENGTH = 12;

/**
 * 首次启动时把管理员建出来，让容器起来就能登录，
 * 不必再进容器手动跑一次脚本。
 *
 * 没给 ADMIN_PASSWORD 就随机生成一个打到日志里——比留一个默认密码
 * 在网上等着被扫要安全得多。
 */
export async function ensureAdmin(
  db: SqliteConnection,
  logger: FastifyBaseLogger,
  env: NodeJS.ProcessEnv,
): Promise<void> {
  if (countUsers(db) > 0) {
    return;
  }

  const username = env.ADMIN_USERNAME?.trim() || "TrustedInstaller";
  const configured = env.ADMIN_PASSWORD ?? "";

  if (configured !== "") {
    if (configured.length < MIN_PASSWORD_LENGTH) {
      logger.error(`ADMIN_PASSWORD 少于 ${MIN_PASSWORD_LENGTH} 个字符，已忽略，改为随机生成。`);
    } else {
      createUser(db, username, await hashPassword(configured));
      logger.info({ username }, "已按环境变量创建管理员。");
      return;
    }
  }

  const generated = randomBytes(12).toString("base64url");
  createUser(db, username, await hashPassword(generated));
  logger.warn(
    { username, password: generated },
    "首次启动，已生成管理员密码。登录后请立即修改，这条日志随即作废。",
  );
}
