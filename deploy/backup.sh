#!/usr/bin/env bash
#
# 博客数据备份。由 blog-backup.timer 每天调用，也可以手动跑：
#
#   sudo bash deploy/backup.sh
#
# 备份落在 ${APP_DIR}/backups，特意放在 Docker 卷外面——卷被误删、
# 或者哪天手滑执行了 docker compose down -v，备份还在。
#
# 库用 SQLite 的 VACUUM INTO 导出而不是拷贝文件：WAL 模式下直接拷贝
# 可能拿到一个写了一半的事务，VACUUM INTO 走的是官方备份接口，
# 导出的一定是一致快照。
#
# 蜜罐的记录**刻意不备份**。它存在另一个卷（trustedinstaller_honeypot）里，
# 下面这些命令碰不到它，是有意的：那里面是别人提交的密码原文，多半来自
# 别处泄露的库。备份是长期留存，等于把无关的人的凭据再抄一份存起来。
# 要留证据另说，但默认不该这么做。

set -euo pipefail

APP_DIR="${APP_DIR:-/srv/trustedinstaller}"
COMPOSE_DIR="${COMPOSE_DIR:-${APP_DIR}/deploy}"
BACKUP_DIR="${BACKUP_DIR:-${APP_DIR}/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%F)"

log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }
die() { printf '[%s] 失败：%s\n' "$(date '+%F %T')" "$*" >&2; exit 1; }

[[ -f "${COMPOSE_DIR}/compose.yaml" ]] || die "找不到 ${COMPOSE_DIR}/compose.yaml"
command -v docker >/dev/null 2>&1 || die "没装 docker"

install -d -m 755 "${BACKUP_DIR}"
cd "${COMPOSE_DIR}"

# 容器没起来就没东西可备份。主动停服是常见操作，所以正常退出而不是报错——
# 否则每次停服都亮一次红灯，久了就会习惯性忽略，真正出问题那次也看不见。
if ! docker compose ps --status running --services 2>/dev/null | grep -qx api; then
	log "api 容器没在运行，本次跳过"
	exit 0
fi

DATABASE_PATH="$(docker compose exec -T api printenv DATABASE_PATH | tr -d '\r')"
UPLOADS_DIR="$(docker compose exec -T api printenv UPLOADS_DIR | tr -d '\r')"
[[ -n "${DATABASE_PATH}" ]] || die "读不到容器里的 DATABASE_PATH"
[[ -n "${UPLOADS_DIR}" ]] || die "读不到容器里的 UPLOADS_DIR"

log "导出数据库"
# 这段 JS 从 stdin 喂给 node，而不是用 -e 塞在命令行里。原因：SQL 里的路径
# 必须用单引号（SQLite 把双引号当标识符），而命令行再套一层 shell 引号极易
# 写错——写成双引号的话，VACUUM INTO 会把路径当列名，报一句没头没脑的
# "SQL logic error"。走 stdin 就完全没有这层纠缠。
docker compose exec -T api rm -f /tmp/blog-snapshot.db
docker compose exec -T api node <<'JS' || die "数据库导出失败"
const { DatabaseSync } = require("node:sqlite");
const db = new DatabaseSync(process.env.DATABASE_PATH);
db.exec("PRAGMA busy_timeout = 10000");
db.exec("VACUUM INTO '/tmp/blog-snapshot.db'");
db.close();
JS

docker compose cp api:/tmp/blog-snapshot.db "${BACKUP_DIR}/blog-${STAMP}.db"
docker compose exec -T api rm -f /tmp/blog-snapshot.db

log "打包上传文件"
# 一次都没上传过时这个目录还不存在，那是正常状态不是故障——
# 但 tar 会因此报错退出，把整个备份判成失败。
if docker compose exec -T api test -d "${UPLOADS_DIR}"; then
	docker compose exec -T api rm -f /tmp/uploads.tgz
	docker compose exec -T api tar -czf /tmp/uploads.tgz \
		-C "$(dirname "${UPLOADS_DIR}")" "$(basename "${UPLOADS_DIR}")"
	docker compose cp api:/tmp/uploads.tgz "${BACKUP_DIR}/uploads-${STAMP}.tar.gz"
	docker compose exec -T api rm -f /tmp/uploads.tgz
else
	log "还没有上传过文件，跳过"
fi

log "清理 ${KEEP_DAYS} 天前的备份"
find "${BACKUP_DIR}" -maxdepth 1 -type f \
	\( -name 'blog-*.db' -o -name 'uploads-*.tar.gz' \) \
	-mtime "+${KEEP_DAYS}" -print -delete

# 盘满的时候备份会静默失败，等到真需要恢复才发现——定期看一眼剩余空间
AVAIL_KB="$(df -Pk "${BACKUP_DIR}" | awk 'NR==2 {print $4}')"
if ((AVAIL_KB < 1048576)); then
	log "警告：${BACKUP_DIR} 所在分区只剩 $((AVAIL_KB / 1024)) MiB"
fi

log "完成，当前备份："
ls -lh "${BACKUP_DIR}" | tail -n +2
