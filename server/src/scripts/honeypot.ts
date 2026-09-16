/**
 * 查看蜜罐命中记录。
 *
 *   docker compose exec honeypot node src/scripts/honeypot.ts [条数]
 *
 * 注意是在 **honeypot 容器**里跑，不是 api：记录存在蜜罐自己的库里，
 * api 容器根本没有那个卷。
 *
 * 只读，默认列最近 30 条。
 *
 * 没做进后台界面是有意的：蜜罐平时静默，一旦有人撞上来你多半想立刻知道，
 * 而不是某天顺手点开才发现。容器日志里也留了 warn 级别的记录：
 *
 *   docker compose logs honeypot | grep 蜜罐
 *
 * 这些密码多半来自别处泄露的库、属于毫不相干的人，看完即止，别导出留存。
 */
import { loadHoneypotConfig } from "../config.ts";
import { openDatabase } from "../db/open.ts";
import { ensureHoneypotSchema, listHits, summarize } from "../repo/honeypot.ts";

const DEFAULT_LIMIT = 30;

const config = loadHoneypotConfig();
const db = openDatabase(config.databasePath);
ensureHoneypotSchema(db);

const requested = Number.parseInt(process.argv[2] ?? "", 10);
const limit = Number.isNaN(requested) || requested <= 0 ? DEFAULT_LIMIT : requested;

const summary = summarize(db);

if (summary.total === 0) {
  console.log("还没有人碰过蜜罐。");
} else {
  console.log(
    `共 ${summary.total} 次命中，来自 ${summary.distinctIps} 个 IP，最早一条在 ${summary.since}。\n`,
  );
  for (const hit of listHits(db, limit)) {
    console.log(`${hit.created_at}  ${hit.ip}  ${hit.path}`);
    console.log(`  账号：${hit.username === null || hit.username === "" ? "（空）" : hit.username}`);
    console.log(`  密码：${hit.password === null || hit.password === "" ? "（空）" : hit.password}`);
    console.log(`  客户端：${hit.user_agent ?? "（未提供）"}`);
    console.log();
  }
}

db.close();
