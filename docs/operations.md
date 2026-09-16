# 运维手册

## 部署

全新机器上，把项目目录带过去，一条命令：

```bash
sudo MAIN_HOST=主站域名 DOWNLOADS_HOST=下载站域名 bash deploy/bootstrap.sh
```

不传域名时脚本会生成 `.env` 后**停下来**提示你填，改完再跑一次即可。
它会依次完成项目归位、系统初始化、构建启动，最后跑一遍就绪检查并列出
还需要人工处理的事。每一步都幂等，可以反复执行。

四个脚本职责不重叠：

| 脚本 | 管什么 |
|---|---|
| `deploy/bootstrap.sh` | 编排，全新机器的第一条命令 |
| `deploy/provision.sh` | 机器，系统层面的初始化，每台一次 |
| `deploy/deploy.sh` | 代码，构建与启动 |
| `deploy/backup.sh` | 数据，每天由定时器调用 |

之后更新：

```bash
cd /srv/trustedinstaller
git pull
sudo bash deploy/deploy.sh
```

`deploy.sh` 里构建与启动是分开的两步：**构建失败时旧容器照常运行**，站点
不会因为一次坏提交而中断，修好再跑一次即可。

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

## 蜜罐

`/admin` 是诱饵。那个登录页与真后台的登录页**是同一个 React 组件**，指向的
接口 `POST /api/admin/session` 只记录来访者，永远不会放行。真后台在
`/Servicemanager`，两者互不相干。

**它跑在独立容器里**（`compose.yaml` 的 `honeypot`），与 `api` 共用镜像、只换
入口（`node src/honeypot.ts`）。共用镜像是刻意的：Fastify 版本、错误格式、
超时行为天然一致，诱饵不会因为哪边改了代码而露出破绽。分开跑则是为了：

- **资源**：每次命中都要跑一次完整 scrypt（约 32MB 内存、约 50ms CPU），跟真
  接口同进程的话，几十个并发就能把站点拖垮。它还带 1 核 / 384MB 上限，被灌爆
  时只波及自己。
- **隔离**：它用自己卷里的库，没有任何路径能读到文章、会话或管理员密码。
- **可摘除**：`docker compose stop honeypot`，主站毫发无伤。

看谁撞上来了：

```bash
docker compose exec honeypot node src/scripts/honeypot.ts   # 最近 30 条
docker compose logs honeypot | grep 蜜罐                     # 实时
```

注意是在 **honeypot** 容器里跑，不是 api——记录在蜜罐自己的库里。写入时会顺手
删掉 90 天前的旧记录，不需要额外维护。

几件刻意为之、改的时候容易踩的事：

- **`/api/admin/*` 在 Caddyfile 里必须排在 `/api/*` 前面**。`handle` 块按书写
  顺序匹配，宽的那条在上面会把诱饵吃掉——而且表面上一切正常，只是蜜罐静默失效。
- **失败响应与真接口逐项对齐**：状态码、错误码、文案、scrypt 开销、250ms 固定
  延迟、连错十次后的 429。两边共用 `http/errorHandler.ts` 与 `http/timing.ts`，
  不各写一份，免得哪天只改了一边。
- **代价**：两边不再共用 `login_attempt` 表，所以撞蜜罐不会连带锁掉真接口。
- **密码记的是原文**，那正是蜜罐的价值所在。但它们多半来自别处泄露的库、属于
  毫不相干的人：看完即止，不要导出留存。
- **生产不发布 sourcemap**（见 `web/vite.config.ts`）。带着 map 就等于把可读
  源码挂在网上，而源码里明写着 `/admin` 是诱饵。

## 备份

`blog-backup.timer` 每天 03:30 跑一次 `deploy/backup.sh`，做三件事：导出数据库、
打包上传目录、删掉两周前的旧份。备份落在 `/srv/trustedinstaller/backups`，
**在 Docker 卷外面**——卷被误删或者手滑 `docker compose down -v` 之后，备份还在。

手动跑一次看结果：

```bash
sudo systemctl start blog-backup
sudo journalctl -u blog-backup -n 30
```

恢复数据库就是把它放回卷里：

```bash
cd /srv/trustedinstaller/deploy
docker compose stop api
docker compose run --rm -v /srv/trustedinstaller/backups:/backup \
  api sh -c 'cp /backup/blog-2026-09-14.db "$DATABASE_PATH"'
docker compose start api
```

上传目录同理，把 `uploads-*.tar.gz` 展开到 `/srv/trustedinstaller/backups` 挂进来的
那个路径下即可。

数据库用 `VACUUM INTO` 导出而不是拷贝文件：WAL 模式下直接拷贝可能拿到一个写了一半的
事务，`VACUUM INTO` 走的是一次性一致快照。

**库和上传文件要一起恢复**，只恢复其中一个，站点会有文章没配图，或者反过来。

定时任务只写 journal，不会主动通知你。要确认它一直在正常跑：

```bash
systemctl list-timers blog-backup.timer
```

## 排障

**站点打不开**：`docker compose ps` 看两个容器是否都在跑；`docker compose logs web` 看证书申请是否失败。

**能打开但接口全挂**：`docker compose logs api`。api 起不来最常见的原因是数据卷权限，
`/app/server/data` 的属主必须是容器内的 `app` 用户。

**登录一直提示密码错误**：连续失败十次会锁定十五分钟，这是设计如此。
等一会儿，或者重启容器没用——计数记在库里，重启不会清零。

**磁盘满了**：先看 `docker system df`。构建缓存是大头，`blog-maintenance.timer` 每周日
会自动清一次，想立刻清就 `sudo systemctl start blog-maintenance`。容器日志已经在
`daemon.json` 里限了上限，不会无限增长。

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
