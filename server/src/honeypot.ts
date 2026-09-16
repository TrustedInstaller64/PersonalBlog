/**
 * 蜜罐进程。与真站点是两个独立的容器，只是共用同一个镜像——
 * 共用镜像这点很重要：Fastify 版本、错误格式、超时行为天然一致，
 * 诱饵的响应不会因为哪边改了代码而露出破绽。
 *
 * 为什么要单独跑：
 *
 *  1. **资源**。每次命中都要跑一次完整 scrypt（约 32MB 内存、约 50ms CPU），
 *     和真接口同进程的话，几十个并发就能把博客打挂。分开跑再配上容器的
 *     内存与 CPU 上限，被灌爆也只波及它自己。
 *  2. **隔离**。它用的是自己的库（HONEYPOT_DB），没有任何路径能读到
 *     文章、会话或管理员密码。
 *  3. **可摘除**。docker compose stop honeypot，主站毫发无伤。
 *
 * 代价是失去了「撞蜜罐连带锁掉真接口」——两边不再共用 login_attempt 表。
 * 那条价值本来就有限：狂打 /admin 的人没在打真登录，而真登录自己有锁定。
 */
import Fastify from "fastify";
import { loadHoneypotConfig } from "./config.ts";
import { openDatabase } from "./db/open.ts";
import { installErrorHandling } from "./http/errorHandler.ts";
import { ensureHoneypotSchema } from "./repo/honeypot.ts";
import { registerHoneypotRoutes } from "./routes/honeypot.ts";

const config = loadHoneypotConfig();
const db = openDatabase(config.databasePath);
ensureHoneypotSchema(db);

const app = Fastify({
  logger: { level: config.logLevel },
  // 前面隔着 Caddy，不认代理头就拿不到真实客户端 IP——而记录 IP 正是它的全部意义
  trustProxy: true,
});

installErrorHandling(app);
registerHoneypotRoutes(app, { db });

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info({ signal }, "收到退出信号");
  try {
    await app.close();
    db.close();
    process.exit(0);
  } catch (error) {
    app.log.error(error, "关闭过程出错");
    process.exit(1);
  }
}

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void shutdown(signal);
  });
}

await app.listen({ host: config.host, port: config.port });
