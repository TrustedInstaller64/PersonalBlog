#!/usr/bin/env bash
#
# 全新 Debian 12 的系统初始化。幂等，可以反复执行。
#
#   sudo bash deploy/provision.sh [公钥文件]
#
# 不给公钥文件时沿用各账号已有的 authorized_keys。
#
# 关于防火墙：这里有意不装 ufw。Docker 直接写 nat 表与 FORWARD 链，
# 不经过 ufw 的规则，结果是"ufw 里 deny 了某端口，容器却照样把它暴露在
# 公网"——以为有防护而实际没有，比不装更危险。入口交给云安全组，
# 容器只映射必要端口即可；确需精细控制就往 DOCKER-USER 链写规则。

set -euo pipefail

DEPLOY_USER="${DEPLOY_USER:-trustedinstaller}"
APP_DIR="/srv/trustedinstaller"
PUBKEY_FILE="${1:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[33m%s\033[0m\n' "$*"; }

if [[ "${EUID}" -ne 0 ]]; then
	echo "需要 root 权限：sudo bash $0" >&2
	exit 1
fi

log "软件源"
CODENAME="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
APT_MIRROR="${APT_MIRROR:-https://mirrors.tuna.tsinghua.edu.cn/debian}"
APT_SECURITY_MIRROR="${APT_SECURITY_MIRROR:-https://mirrors.tuna.tsinghua.edu.cn/debian-security}"

# 用 DVD 装出来的机器，sources.list 里常常只有一条 cdrom:// 源——光盘早就不在
# 了，而 apt update 会因为这一条整个失败，后面每一步都跟着挂。这里直接写成
# 网络镜像。服务器在境外就把这两个变量换成官方地址。
cat >/etc/apt/sources.list <<EOF
deb ${APT_MIRROR} ${CODENAME} main contrib non-free non-free-firmware
deb ${APT_MIRROR} ${CODENAME}-updates main contrib non-free non-free-firmware
deb ${APT_SECURITY_MIRROR} ${CODENAME}-security main contrib non-free non-free-firmware
EOF

# 光盘源也可能被塞在 sources.list.d 里。先判断再动手：grep 没匹配时退出码是 1，
# 直接接进管道会被 pipefail 判成失败，把整个脚本带走。
if grep -rqs '^deb cdrom:' /etc/apt/sources.list.d/ 2>/dev/null; then
	grep -rl '^deb cdrom:' /etc/apt/sources.list.d/ | xargs rm -f
fi

apt-get update

log "系统基础"
timedatectl set-timezone Asia/Shanghai
export DEBIAN_FRONTEND=noninteractive
apt-get -y full-upgrade
apt-get install -y --no-install-recommends ca-certificates curl gnupg rsync unattended-upgrades

# 只自动装安全更新，不必担心某天被推上一个大版本
systemctl enable --now unattended-upgrades

log "部署账号 ${DEPLOY_USER}"
if ! id -u "${DEPLOY_USER}" >/dev/null 2>&1; then
	adduser --disabled-password --gecos "" "${DEPLOY_USER}"
fi
usermod -aG sudo "${DEPLOY_USER}"

if [[ -n "${PUBKEY_FILE}" ]]; then
	if [[ ! -f "${PUBKEY_FILE}" ]]; then
		echo "找不到公钥文件：${PUBKEY_FILE}" >&2
		exit 1
	fi
	for target in root "${DEPLOY_USER}"; do
		home="$(getent passwd "${target}" | cut -d: -f6)"
		install -d -m 700 -o "${target}" -g "${target}" "${home}/.ssh"
		touch "${home}/.ssh/authorized_keys"
		while IFS= read -r key; do
			[[ -z "${key}" ]] && continue
			grep -qxF "${key}" "${home}/.ssh/authorized_keys" 2>/dev/null ||
				echo "${key}" >>"${home}/.ssh/authorized_keys"
		done <"${PUBKEY_FILE}"
		chmod 600 "${home}/.ssh/authorized_keys"
		chown "${target}:${target}" "${home}/.ssh/authorized_keys"
	done
else
	warn "未提供公钥文件，沿用现有 authorized_keys。"
fi

log "SSH 加固"
install -d -m 755 /etc/ssh/sshd_config.d
cat >/etc/ssh/sshd_config.d/10-hardening.conf <<'EOF'
# root 照常登录，但只认密钥。真正的攻击面是密码认证而不是 root 这个身份，
# 互联网上每天都在爆破 root 密码，而密钥没法被爆破。
#
# 用 prohibit-password 而不是 yes：即使日后有人为了别的账号把
# PasswordAuthentication 打开，root 也不会被连带暴露。这两条各管一段，
# 不该互相依赖。
PermitRootLogin prohibit-password
PubkeyAuthentication yes
PasswordAuthentication no
KbdInteractiveAuthentication no
EOF

# 先校验再重载，配置写错也不会把自己锁在门外
sshd -t
systemctl reload ssh

log "Docker"
if ! command -v docker >/dev/null 2>&1; then
	install -m 0755 -d /etc/apt/keyrings
	curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
	chmod a+r /etc/apt/keyrings/docker.asc

	# shellcheck disable=SC1091
	echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" \
		>/etc/apt/sources.list.d/docker.list

	apt-get update
	apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
usermod -aG docker "${DEPLOY_USER}"

# 不加日志上限的话，容器日志会把盘写满——这是自建服务器最常见的
# "跑了三个月突然挂掉"的原因。
#
# 镜像加速走镜像站而不是代理：代理不是常开的，挂上去之后哪天代理停了，
# 镜像跟着拉不下来，而故障现场看上去和网络无关。服务器在境外就把
# REGISTRY_MIRROR 设成空串。
REGISTRY_MIRROR="${REGISTRY_MIRROR:-https://docker.m.daocloud.io}"
MIRRORS_JSON=""
[[ -n "${REGISTRY_MIRROR}" ]] && MIRRORS_JSON=",
  \"registry-mirrors\": [\"${REGISTRY_MIRROR}\"]"

cat >/etc/docker/daemon.json <<EOF
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }${MIRRORS_JSON}
}
EOF
systemctl restart docker
docker info >/dev/null || { echo "docker 起不来，检查 /etc/docker/daemon.json" >&2; exit 1; }

log "目录"
install -d -m 755 -o "${DEPLOY_USER}" -g "${DEPLOY_USER}" "${APP_DIR}"
# 备份放在卷外面，容器卷出什么事都不影响它
install -d -m 755 -o "${DEPLOY_USER}" -g "${DEPLOY_USER}" "${APP_DIR}/backups"

log "备份与清理定时任务"
install -m 755 "${SCRIPT_DIR}/backup.sh" /usr/local/sbin/blog-backup
install -m 644 "${SCRIPT_DIR}/systemd/"*.service /etc/systemd/system/
install -m 644 "${SCRIPT_DIR}/systemd/"*.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now blog-backup.timer blog-maintenance.timer
systemctl list-timers blog-backup.timer blog-maintenance.timer --no-pager

log "内核参数"
cat >/etc/sysctl.d/60-trustedinstaller.conf <<'EOF'
vm.swappiness = 10
net.core.somaxconn = 1024
EOF
sysctl --system >/dev/null

log "完成"
cat <<EOF
接下来：

  1. 把代码放到 ${APP_DIR}，或者只放 deploy/ 与构建上下文
  2. 复制 deploy/.env.example 为 deploy/.env 并按需修改
  3. cd deploy && docker compose up -d

私有部署首次启动时，如果没有设 ADMIN_PASSWORD，管理员密码会随机生成
并打印在容器日志里：

  docker compose logs api | grep 管理员密码

登录后请立刻用 server/src/scripts/set-password.ts 换掉。
EOF
