/**
 * 设置管理员密码。
 *
 * 没有找回密码流程是有意的：一次 SSH 换一次密码，比维护一套邮箱重置
 * 简单得多，也少掉一整条可以被攻击的路径。
 *
 *   node server/src/scripts/set-password.ts [用户名]
 *
 * 交互式终端下输入不回显；也可以从管道喂：
 *   printf '%s' '新密码' | node server/src/scripts/set-password.ts
 */
import { hashPassword } from "../auth/password.ts";
import { loadConfig } from "../config.ts";
import { migrate } from "../db/migrate.ts";
import { openDatabase } from "../db/open.ts";
import { deleteSessionsOfUser } from "../repo/sessions.ts";
import { createUser, findUserByName, updatePassword } from "../repo/users.ts";

const MIN_LENGTH = 12;

const config = loadConfig();
const db = openDatabase(config.databasePath);
migrate(db);

const username = process.argv[2]?.trim() || "TrustedInstaller";
const password = await readPassword();

if (password.length < MIN_LENGTH) {
  console.error(`密码至少 ${MIN_LENGTH} 个字符。`);
  process.exit(1);
}

const passwordHash = await hashPassword(password);
const existing = findUserByName(db, username);

if (existing === undefined) {
  createUser(db, username, passwordHash);
  console.log(`已创建管理员 ${username}。`);
} else {
  updatePassword(db, existing.id, passwordHash);
  // 改密码意味着旧会话不再可信，一并作废
  deleteSessionsOfUser(db, existing.id);
  console.log(`已更新 ${username} 的密码，原有登录状态全部失效。`);
}

db.close();

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(chunk as Buffer);
    }
    return Buffer.concat(chunks).toString("utf8").trim();
  }
  return readHidden("新密码：");
}

/** 关掉回显逐字符读，免得密码留在终端历史或者旁观者眼里 */
function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;

    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();

    let value = "";
    const onData = (char: string) => {
      if (char === "\n" || char === "\r" || char === "\u0004") {
        finish();
        resolve(value);
        return;
      }
      if (char === "\u0003") {
        process.stdout.write("\n");
        process.exit(130);
      }
      if (char === "\u007f") {
        value = value.slice(0, -1);
        return;
      }
      value += char;
    };

    function finish() {
      stdin.setRawMode(wasRaw);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stdout.write("\n");
    }

    stdin.on("data", onData);
  });
}
