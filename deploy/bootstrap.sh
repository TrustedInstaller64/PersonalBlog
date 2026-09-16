#!/usr/bin/env bash
#
# 全新机器上的第一条命令。把项目目录带到服务器，然后：
#
#   sudo bash deploy/bootstrap.sh
#
# 依次完成：项目就位 → 配置 → 系统初始化 → 构建启动 → 就绪检查。
# 每一步都幂等，可以反复执行。
#
# 域名没填时脚本会停下来让你先填。这不是偷懒——域名写错的代价是给一个
# 不属于你的域名签了证书，值得一次人工确认。想一步到位就显式给出：
#
#   sudo MAIN_HOST=blog.example.com DOWNLOADS_HOST=dl.example.com bash deploy/bootstrap.sh
#
# 这一步只做「让站点在机器上跑起来」。DNS 解析、管理员密码这些还得人来。

set -euo pipefail

APP_DIR="${APP_DIR:-/srv/trustedinstaller}"
DEPLOY_USER="${DEPLOY_USER:-trustedinstaller}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
PUBKEY_FILE="${1:-}"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[33m%s\033[0m\n' "$*"; }
die() { printf '\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[[ "${EUID}" -eq 0 ]] || die "需要 root：sudo bash $0"

# ---------------------------------------------------------------- 项目就位 ---
# 项目可能被放在任意目录（/root、/tmp、U 盘挂载点……），统一挪到部署位置，
# 免得代码散落在两处、更新时改错那一份。
if [[ "${PROJECT_DIR}" != "${APP_DIR}" ]]; then
	log "项目移到 ${APP_DIR}"
	install -d -m 755 "${APP_DIR}"
	# 排除项里最要紧的是 .env：脚本靠「.env 不存在」判断该不该生成配置，
	# 若把本地那份带过去，这一步会静默跳过，开发配置直接变成生产配置。
	# 运行时数据同理——容器用的是 Docker 命名卷，宿主机这份带过去只会造成混淆。
	tar -C "${PROJECT_DIR}" \
		--exclude='.git' --exclude='node_modules' --exclude='dist' \
		--exclude='server/data' --exclude='backups' --exclude='.env' \
		--exclude='._*' --exclude='.DS_Store' -cf - . | tar -C "${APP_DIR}" -xf -
	exec bash "${APP_DIR}/deploy/bootstrap.sh" "$@"
fi

# -------------------------------------------------------------------- 配置 ---
if [[ ! -f "${SCRIPT_DIR}/.env" ]]; then
	if [[ -n "${MAIN_HOST:-}" && -n "${DOWNLOADS_HOST:-}" ]]; then
		log "按传入的域名生成 .env"
		{
			printf 'MAIN_HOST=%s\n' "${MAIN_HOST}"
			printf 'DOWNLOADS_HOST=%s\n' "${DOWNLOADS_HOST}"
			printf 'ALLOWED_ORIGINS=https://%s,https://%s\n' "${MAIN_HOST}" "${DOWNLOADS_HOST}"
			grep -vE '^(MAIN_HOST|DOWNLOADS_HOST|ALLOWED_ORIGINS)=' "${SCRIPT_DIR}/.env.example"
		} >"${SCRIPT_DIR}/.env"
		chmod 600 "${SCRIPT_DIR}/.env"
	else
		cp "${SCRIPT_DIR}/.env.example" "${SCRIPT_DIR}/.env"
		chmod 600 "${SCRIPT_DIR}/.env"
		warn "先填域名，再重新执行本脚本。"
		cat <<EOF

  ${SCRIPT_DIR}/.env

需要改的至少两项：

  MAIN_HOST       主站域名
  DOWNLOADS_HOST  下载站域名

顺带确认 COOKIE_DOMAIN 与 ALLOWED_ORIGINS 是否跟着域名走。
改完执行：

  sudo bash ${APP_DIR}/deploy/bootstrap.sh

不想手工编辑，就下次带上域名：

  sudo MAIN_HOST=主站域名 DOWNLOADS_HOST=下载站域名 bash ${APP_DIR}/deploy/bootstrap.sh
EOF
		exit 0
	fi
fi

# ------------------------------------------------------------ 系统初始化 ---
bash "${SCRIPT_DIR}/provision.sh" "${PUBKEY_FILE}"

# 代码归部署账号所有，之后用普通账号就能改，不必事事 root
chown -R "${DEPLOY_USER}:${DEPLOY_USER}" "${APP_DIR}"

# ---------------------------------------------------------------- 部署 ---
bash "${SCRIPT_DIR}/deploy.sh"

# ------------------------------------------------------------ 就绪检查 ---
log "生产就绪检查"

printf '容器:     '
docker compose --project-directory "${SCRIPT_DIR}" ps --status running --services 2>/dev/null | tr '\n' ' '
echo

# 用 is-active 而不是 list-timers：后者的表头和 "N timers listed." 尾巴
# 都得额外过滤，is-active 直接给状态
printf '定时器:   '
systemctl is-active blog-backup.timer blog-maintenance.timer 2>/dev/null | tr '\n' ' '
echo

printf 'SSH 密码认证: '
sshd -T 2>/dev/null | awk '/^passwordauthentication/ {print $2}'

cat <<EOF

还需要人工处理的三件事：

  1. 给两个域名加 A 记录，指向本机公网 IP

  2. 拿管理员密码（首次启动时随机生成，只打印一次）：

       docker compose --project-directory ${SCRIPT_DIR} logs api | grep 管理员密码

     登录后立刻用 server/src/scripts/set-password.ts 换掉

  3. 云厂商安全组只放行 22 / 80 / 443，其余一律关掉
EOF
