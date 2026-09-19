#!/usr/bin/env bash
#
# 部署或更新应用。在服务器上执行，可以反复跑：
#
#   sudo bash deploy/deploy.sh
#
# 只负责「构建 → 启动 → 自检」三件事。系统层面的初始化在 provision.sh 里，
# 两者互不干涉：换代码跑这个，换机器才跑那个。
#
# build 和 up 特意分成两步：构建失败时旧容器照常运行，站点不会因为一次
# 坏提交而中断。写成 docker compose up -d --build 就没有这层保护了。

set -euo pipefail

APP_DIR="${APP_DIR:-/srv/trustedinstaller}"
COMPOSE_DIR="${COMPOSE_DIR:-${APP_DIR}/deploy}"
WAIT_SECONDS="${WAIT_SECONDS:-60}"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
die() { printf '\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[[ -f "${COMPOSE_DIR}/compose.yaml" ]] || die "找不到 ${COMPOSE_DIR}/compose.yaml"
[[ -f "${COMPOSE_DIR}/.env" ]] || die "缺少 .env：先 cp .env.example .env 并按需修改"
command -v docker >/dev/null 2>&1 || die "没装 docker，先跑 provision.sh"

cd "${COMPOSE_DIR}"

# 从 .env 里取站点域名，自检要用。
#
# 刻意不用 source：.env 是给 docker compose 读的格式，值里可以带空格
# （MAIN_TLS=tls internal），用 shell 去 source 会把它当成命令执行。
# 顺带也避免了执行 .env 里的任意内容。
env_value() {
	sed -n "s/^$1=//p" .env | tail -n 1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"
}
HOST="$(env_value MAIN_HOST)"
HOST="${HOST%% *}"
HOST="${HOST:-localhost}"

# 证书可能是自签的（内网测试机），所以 -k；https 连不上再退回 http，
# 免得一套脚本只认其中一种部署形态
probe() {
	local path="$1"
	curl -fsSk --max-time 5 --resolve "${HOST}:443:127.0.0.1" "https://${HOST}${path}" >/dev/null 2>&1 && return 0
	curl -fsS --max-time 5 --resolve "${HOST}:80:127.0.0.1" "http://${HOST}${path}" >/dev/null 2>&1 && return 0
	return 1
}

log "构建镜像"
docker compose build

log "启动容器"
docker compose up -d

log "等待接口就绪（最多 ${WAIT_SECONDS} 秒）"
deadline=$((SECONDS + WAIT_SECONDS))
until probe /api/articles; do
	if ((SECONDS >= deadline)); then
		echo
		docker compose logs --tail 30 api
		die "接口在 ${WAIT_SECONDS} 秒内没有就绪"
	fi
	sleep 2
done

# 蜜罐单独探一次：它挂了不会影响主站，所以上面的探活发现不了，
# 而 /admin 会静默变成 502——那是诱饵，不能让它露馅。
#
# 用 GET 而不是 POST：诱饵的 GET 不写记录，探活因此不会污染命中日志，
# 也不会把部署机的 IP 送进锁定名单。
if ! probe /api/admin/session; then
	docker compose logs --tail 20 honeypot
	die "蜜罐没起来，/admin 会返回 502"
fi

# 诱饵的 Caddy 规则必须用精确路径。真实后台的 API 也在 /api/admin/ 下面，
# 一旦写成前缀匹配，它们会被整块转给蜜罐，后台里点任何东西都报「接口不存在」。
#
# 这种情况从响应上分辨不出来——两个容器对同一个路径返回的 404 一字不差，
# 所以只能查请求落在了哪个容器。这个回归真发生过一次，探活当时是绿的。
log "校验诱饵路由没有吃掉后台接口"
curl -sk -o /dev/null --max-time 5 --resolve "${HOST}:443:127.0.0.1" \
	"https://${HOST}/api/admin/articles" 2>/dev/null || true
if docker compose logs --since 20s honeypot 2>/dev/null | grep -q "api/admin/articles"; then
	die "后台接口被诱饵路由吃掉了：Caddyfile 里 @decoy 那条要写成精确路径"
fi
echo "  后台接口路由正常"

log "完成"
docker compose ps --format "table {{.Service}}\t{{.Status}}"
