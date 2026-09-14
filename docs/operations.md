# 运维手册

## 部署

首次上机：

```bash
sudo bash deploy/provision.sh ~/public_key.pub   # 系统初始化，幂等
cd deploy
cp .env.example .env && vi .env                  # 改域名、端口、管理员
docker compose up -d
docker compose logs api | grep 管理员密码         # 没设 ADMIN_PASSWORD 时看这里
```

之后更新：

```bash
git pull
docker compose up -d --build
```

前端产物在 web 镜像里，后端代码在 api 镜像里，两者都会重建；
数据在 `data` 命名卷里，不受影响。

内网机器到不了 ACME 验证，把 `.env` 里的 `MAIN_TLS` 与 `DOWNLOADS_TLS`
设成 `tls internal` 用自签证书，浏览器会提示不受信任，属正常现象。

## 改密码

没有找回密码流程是有意的：一次 SSH 换一次密码，比维护一套邮箱重置简单得多，
也少掉一整条可以被攻击的路径。

```bash
docker compose exec api node src/scripts/set-password.ts
```

改完该账号的所有登录状态立即失效。

## 后台地址

管理后台在 `/Servicemanager`，前缀定义在 `web/src/pages/admin/paths.ts`，
改一处就能整体挪走。

把地址写得不显眼只是减少被扫描到的概率，**不是防护本身**。真正的防线是
登录限流：同一 IP 十五分钟内失败十次即锁定，计数记在库里，重启进程不会清零。
API 端点（`/api/session`）无论如何都是公开的，攻击者不需要知道后台页面地址
也能尝试登录，所以别把地址当成安全边界。

## 备份

数据库用 SQLite 的在线备份，不依赖命令行工具，也不用停服：

```bash
docker compose exec api node -e "
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync('/app/server/data/blog.db');
  db.exec(\"VACUUM INTO '/app/server/data/backups/blog-\$(date +%F).db'\");
  db.close();
"
```

上传的文件在同一个卷里，用 `docker run --rm -v trustedinstaller_data:/data -v $PWD:/backup alpine tar czf /backup/uploads.tgz -C /data uploads` 打包带走。

**库和上传文件要一起备份**，只备份其中一个，恢复出来的站点会有文章没配图，或者反过来。

## 排障

**站点打不开**：`docker compose ps` 看两个容器是否都在跑；`docker compose logs web` 看证书申请是否失败。

**能打开但接口全挂**：`docker compose logs api`。api 起不来最常见的原因是数据卷权限，
`/app/server/data` 的属主必须是容器内的 `app` 用户。

**登录一直提示密码错误**：连续失败十次会锁定十五分钟，这是设计如此。
等一会儿，或者重启容器没用——计数记在库里，重启不会清零。

**磁盘满了**：先看 `docker system df`。构建缓存是大头，`docker builder prune` 可以清掉。
容器日志已经在 `daemon.json` 里限了上限，不会无限增长。

**下载速度慢**：服务器上行带宽是硬上限，与程序无关。大文件建议先自行压缩。

## 已知限制与待办

- **图片不做引用计数**：同一张图被多篇文章引用时磁盘上只存一份，
  因此删文章不会删图。长期运行后可以写个孤儿扫描脚本清理，目前不做。
- **不做服务端图片压缩**：那需要引入 native 依赖，与"少依赖"的取舍冲突。
  上传前自行压缩。
- **没有 ORM**：SQL 手写，字段变更要同时改 SQL、类型、映射三处。
  迁移文件按编号顺序执行，没有回滚脚本——写错了补一条新的修正迁移。
- **搜索是 `LIKE` 全表扫描**：五千行在毫秒级，等文章数上千再考虑换 FTS5。
  换的时候要注意 FTS5 对两字中文查询会静默返回空。
- **会话 Cookie 会发给所有子域**：线上设了 `COOKIE_DOMAIN` 之后，
  将来新增的子站也会收到它。个人站点可以接受，但这是个真实的攻击面扩大。
