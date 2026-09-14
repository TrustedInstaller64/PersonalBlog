import { buildApp } from "./app.ts";
import { ensureAdmin } from "./auth/ensureAdmin.ts";
import { loadConfig } from "./config.ts";
import { migrate } from "./db/migrate.ts";
import { openDatabase } from "./db/open.ts";

const config = loadConfig();
const db = openDatabase(config.databasePath);

const applied = migrate(db);

const app = buildApp({ config, db });

if (applied.length > 0) {
  app.log.info({ applied }, "已应用数据库迁移");
}

// 建库、迁移、建管理员都在进程启动时完成，容器起来就是一个可用的站点
await ensureAdmin(db, app.log, process.env);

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
