#!/usr/bin/env bash
#=============================================================
# QQBot 一键部署（Ubuntu / Debian / CentOS / Rocky）
#
#   用法：
#     sudo bash deploy/deploy.sh                 # 按 deploy.env 部署
#     sudo bash deploy/deploy.sh --with-data     # 额外导入 deploy/data.sql
#     sudo bash deploy/deploy.sh --no-install    # 跳过装 Node/MySQL
#     sudo bash deploy/deploy.sh --caddy bot.example.com   # 自动写 Caddy 反代
#
#   脚本可重复执行：已存在的 .env 不会被覆盖，数据库表用 IF NOT EXISTS。
#=============================================================
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
PKG_ROOT=$(cd "${SCRIPT_DIR}/.." && pwd)
if [ ! -f "${PKG_ROOT}/package.json" ]; then
  PKG_ROOT="${SCRIPT_DIR}"
fi

WITH_DATA=auto
SKIP_INSTALL=0
CLI_CADDY=
while [ $# -gt 0 ]; do
  case "$1" in
    --with-data) WITH_DATA=yes ;;
    --no-data) WITH_DATA=no ;;
    --no-install) SKIP_INSTALL=1 ;;
    --caddy) CLI_CADDY="${2:-}"; shift ;;
    --caddy=*) CLI_CADDY="${1#*=}" ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) printf '未知参数：%s\n' "$1" >&2; exit 1 ;;
  esac
  shift
done

# ---------- 配置 ----------
if [ -f "${SCRIPT_DIR}/deploy.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "${SCRIPT_DIR}/deploy.env"
  set +a
fi

APP_DIR=${APP_DIR:-/opt/qqbot}
SERVICE_NAME=${SERVICE_NAME:-qqbot}
NODE_VERSION=${NODE_VERSION:-20.18.1}
DB_NAME=${DB_NAME:-qqbot}
DB_USER=${DB_USER:-qqbot}
DB_HOST=${DB_HOST:-127.0.0.1}
DB_PORT=${DB_PORT:-3306}
DB_PASSWORD=${DB_PASSWORD:-}
DB_ROOT_PASSWORD=${DB_ROOT_PASSWORD:-}
HTTP_PORT=${HTTP_PORT:-8788}
HTTP_TOKEN=${HTTP_TOKEN:-}
IMPORT_DATA=${IMPORT_DATA:-auto}
# Caddy：给了域名才动系统配置；--caddy 优先于 deploy.env
CADDY_DOMAIN=${CLI_CADDY:-${CADDY_DOMAIN:-}}
CADDYFILE=${CADDYFILE:-/etc/caddy/Caddyfile}
CADDY_SITE_FILE=${CADDY_SITE_FILE:-/etc/caddy/qqbot.caddy}

# ---------- 输出 ----------
if [ -t 1 ]; then
  C_G=$'\033[32m'; C_Y=$'\033[33m'; C_R=$'\033[31m'; C_B=$'\033[36m'; C_0=$'\033[0m'
else
  C_G=; C_Y=; C_R=; C_B=; C_0=
fi
step() { printf '\n%s==> %s%s\n' "$C_B" "$*" "$C_0"; }
ok()   { printf '%s  ✓ %s%s\n' "$C_G" "$*" "$C_0"; }
warn() { printf '%s  ! %s%s\n' "$C_Y" "$*" "$C_0"; }
die()  { printf '%s  ✗ %s%s\n' "$C_R" "$*" "$C_0"; exit 1; }

need_root() {
  [ "$(id -u)" = "0" ] || die "请用 root 运行：sudo bash deploy/deploy.sh"
}

rand_secret() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 16
  else
    node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
  fi
}

install_pkg() {
  if command -v apt-get >/dev/null 2>&1; then
    DEBIAN_FRONTEND=noninteractive apt-get install -y -o Acquire::Retries=3 "$@"
  elif command -v dnf >/dev/null 2>&1; then
    dnf install -y "$@"
  elif command -v yum >/dev/null 2>&1; then
    yum install -y "$@"
  else
    die "没找到包管理器（apt/dnf/yum）"
  fi
}

mysql_service() {
  if systemctl list-unit-files 2>/dev/null | grep -q '^mysql\.service'; then
    echo mysql
  elif systemctl list-unit-files 2>/dev/null | grep -q '^mysqld\.service'; then
    echo mysqld
  elif systemctl list-unit-files 2>/dev/null | grep -q '^mariadb\.service'; then
    echo mariadb
  else
    echo ""
  fi
}

mysql_root_exec() {
  if [ -n "${DB_ROOT_PASSWORD}" ]; then
    MYSQL_PWD="${DB_ROOT_PASSWORD}" mysql -uroot -e "$1"
  else
    mysql -uroot -e "$1" 2>/dev/null || MYSQL_PWD='' mysql -uroot -e "$1"
  fi
}

mysql_user_exec() {
  MYSQL_PWD="${DB_PASSWORD}" mysql -u"${DB_USER}" "$@"
}

#=============================================================
need_root

step "检查运行环境"
[ -f "${PKG_ROOT}/package.json" ] || die "找不到 package.json，请在解压后的目录里运行"
[ -d "${PKG_ROOT}/dist" ] || die "缺少 dist/，请先在本机执行 npm run build 再打包"
ok "部署包：${PKG_ROOT}"

# ---------- Node ----------
step "准备 Node.js"
NODE_BIN=$(command -v node || true)
if [ -n "${NODE_BIN}" ]; then
  NODE_MAJOR=$("${NODE_BIN}" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
else
  NODE_MAJOR=0
fi

if [ "${NODE_MAJOR}" -ge 18 ]; then
  ok "已安装 Node $(node -v)"
elif [ "${SKIP_INSTALL}" = "1" ]; then
  die "Node 版本过低（需要 >=18），且指定了 --no-install"
else
  case "$(uname -m)" in
    x86_64|amd64) NARCH=x64 ;;
    aarch64|arm64) NARCH=arm64 ;;
    *) die "不支持的 CPU 架构：$(uname -m)" ;;
  esac
  NODE_PKG="node-v${NODE_VERSION}-linux-${NARCH}"
  NODE_URL="https://npmmirror.com/mirrors/node/v${NODE_VERSION}/${NODE_PKG}.tar.xz"
  warn "未检测到 Node >=18，从 npmmirror 安装 v${NODE_VERSION}…"
  command -v curl >/dev/null 2>&1 || install_pkg curl
  command -v xz  >/dev/null 2>&1 || install_pkg xz-utils 2>/dev/null || install_pkg xz 2>/dev/null || true
  curl -fL --retry 3 --connect-timeout 15 -o /tmp/${NODE_PKG}.tar.xz "${NODE_URL}"
  mkdir -p /usr/local/lib/nodejs
  tar -xJf /tmp/${NODE_PKG}.tar.xz -C /usr/local/lib/nodejs
  ln -sf "/usr/local/lib/nodejs/${NODE_PKG}/bin/node" /usr/local/bin/node
  ln -sf "/usr/local/lib/nodejs/${NODE_PKG}/bin/npm"  /usr/local/bin/npm
  ln -sf "/usr/local/lib/nodejs/${NODE_PKG}/bin/npx"  /usr/local/bin/npx
  rm -f /tmp/${NODE_PKG}.tar.xz
  ok "Node 安装完成：$(node -v)"
fi
NODE_BIN=$(command -v node)

# ---------- MySQL ----------
step "准备 MySQL"
MYSQL_LOCAL=1
if [ "${DB_HOST}" != "127.0.0.1" ] && [ "${DB_HOST}" != "localhost" ]; then
  MYSQL_LOCAL=0
  warn "数据库使用远程 ${DB_HOST}:${DB_PORT}，跳过本机安装与建库（请确认库和账号已存在）"
fi

if [ "${MYSQL_LOCAL}" = "1" ]; then
  if ! command -v mysql >/dev/null 2>&1; then
    if [ "${SKIP_INSTALL}" = "1" ]; then
      die "未安装 MySQL 客户端，且指定了 --no-install"
    fi
    warn "未检测到 MySQL，开始安装（首次较慢，请耐心）…"
    if command -v apt-get >/dev/null 2>&1; then
      apt-get update -o Acquire::Retries=3 || true
      install_pkg mysql-server
    else
      install_pkg mysql-server || install_pkg mariadb-server
    fi
  fi
  SVC=$(mysql_service)
  if [ -n "${SVC}" ]; then
    systemctl enable --now "${SVC}" >/dev/null 2>&1 || true
  fi
  for _ in $(seq 1 30); do
    if mysqladmin ping --silent >/dev/null 2>&1; then break; fi
    sleep 2
  done
  mysqladmin ping --silent >/dev/null 2>&1 || die "MySQL 未启动，检查 systemctl status mysql"
  ok "MySQL 已就绪"

  step "创建数据库与账号"
  [ -n "${DB_PASSWORD}" ] || DB_PASSWORD=$(rand_secret)
  mysql_root_exec "SELECT 1" >/dev/null 2>&1 || die "root 连不上 MySQL，请在 deploy.env 里填 DB_ROOT_PASSWORD"
  mysql_root_exec "CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
  mysql_root_exec "CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';"
  mysql_root_exec "ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';"
  mysql_root_exec "GRANT ALL PRIVILEGES ON \`${DB_NAME}\`.* TO '${DB_USER}'@'localhost'; FLUSH PRIVILEGES;"
  ok "库 ${DB_NAME} / 用户 ${DB_USER} 就绪"

  step "初始化表结构"
  mysql_user_exec "${DB_NAME}" < "${SCRIPT_DIR}/schema.sql"
  TABLE_COUNT=$(mysql_user_exec -N -B "${DB_NAME}" -e \
    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='${DB_NAME}' AND table_name LIKE 'bot\_%';")
  ok "已就绪 ${TABLE_COUNT} 张 bot_ 表"
fi

# ---------- 部署文件 ----------
step "部署程序到 ${APP_DIR}"
mkdir -p "${APP_DIR}/data"
[ -f "${APP_DIR}/.env" ] && cp -a "${APP_DIR}/.env" "/tmp/${SERVICE_NAME}.env.bak" && warn "已备份旧 .env 到 /tmp/${SERVICE_NAME}.env.bak"

rm -rf "${APP_DIR}/dist"
cp -a "${PKG_ROOT}/dist" "${APP_DIR}/"
[ -d "${PKG_ROOT}/public" ] && { rm -rf "${APP_DIR}/public"; cp -a "${PKG_ROOT}/public" "${APP_DIR}/"; }
[ -d "${PKG_ROOT}/data" ] && cp -a "${PKG_ROOT}/data" "${APP_DIR}/" 2>/dev/null || true
cp -f "${PKG_ROOT}/package.json" "${APP_DIR}/"
[ -f "${PKG_ROOT}/package-lock.json" ] && cp -f "${PKG_ROOT}/package-lock.json" "${APP_DIR}/"
cp -f "${PKG_ROOT}/README.md" "${APP_DIR}/" 2>/dev/null || true
ok "文件已同步"

step "安装依赖"
cd "${APP_DIR}"
npm config set registry https://registry.npmmirror.com >/dev/null 2>&1 || true
if [ -f package-lock.json ]; then
  npm ci --omit=dev --no-audit --no-fund
else
  npm install --omit=dev --no-audit --no-fund
fi
ok "依赖安装完成"

# ---------- 配置 ----------
step "写入运行配置"
if [ -f "${APP_DIR}/.env" ]; then
  ok ".env 已存在，保持原样（数据库密码若变化请手动改）"
  if ! grep -q "^QQBOT_DB_PASSWORD=${DB_PASSWORD}$" "${APP_DIR}/.env" 2>/dev/null; then
    warn "注意：.env 里的 QQBOT_DB_PASSWORD 与本次数据库密码不一致，需要手动同步"
  fi
else
  [ -n "${HTTP_TOKEN}" ] || HTTP_TOKEN=$(rand_secret)
  [ -n "${QQBOT_APP_ID:-}" ] || die "deploy.env 里缺少 QQBOT_APP_ID"
  [ -n "${QQBOT_CLIENT_SECRET:-}" ] || die "deploy.env 里缺少 QQBOT_CLIENT_SECRET"
  cat > "${APP_DIR}/.env" <<EOF
QQBOT_APP_ID=${QQBOT_APP_ID}
QQBOT_CLIENT_SECRET=${QQBOT_CLIENT_SECRET}
QQBOT_INTENTS=${QQBOT_INTENTS:-GROUP_AND_C2C_EVENT}
QQBOT_SHARD=0,1
QQBOT_ALLOWED_GROUPS=${QQBOT_ALLOWED_GROUPS:-}
QQBOT_ADMIN_USERS=${QQBOT_ADMIN_USERS:-}
QQBOT_COMMAND_PREFIX=/
QQBOT_HTTP_ENABLED=true
QQBOT_HTTP_HOST=127.0.0.1
QQBOT_HTTP_PORT=${HTTP_PORT}
QQBOT_HTTP_TOKEN=${HTTP_TOKEN}
QQBOT_LOG_LEVEL=info
QQBOT_LOG_FILE=logs
QQBOT_DB_ENABLED=true
QQBOT_DB_HOST=${DB_HOST}
QQBOT_DB_PORT=${DB_PORT}
QQBOT_DB_USER=${DB_USER}
QQBOT_DB_PASSWORD=${DB_PASSWORD}
QQBOT_DB_NAME=${DB_NAME}
QQBOT_DB_PREFIX=bot_
QQBOT_MC_DEFAULT_JAVA=1
QQBOT_MC_DEFAULT_BEDROCK=1
QQBOT_PLAN_ENABLED=false
QQBOT_DATA_FILE=./data/store.json
QQBOT_WELCOME_ENABLED=true
QQBOT_WELCOME_TEXT=你好呀！@我 发 /help 可以查看我的全部功能。
QQBOT_WEBHOOK_ENABLED=${QQBOT_WEBHOOK_ENABLED:-false}
QQBOT_WEBHOOK_HOST=0.0.0.0
QQBOT_WEBHOOK_PORT=${QQBOT_WEBHOOK_PORT:-8080}
QQBOT_WEBHOOK_PATH=${QQBOT_WEBHOOK_PATH:-/webhook}
QQBOT_AI_ENABLED=${QQBOT_AI_ENABLED:-false}
QQBOT_AI_BASE_URL=${QQBOT_AI_BASE_URL:-https://api.deepseek.com/v1}
QQBOT_AI_API_KEY=${QQBOT_AI_API_KEY:-}
QQBOT_AI_MODEL=${QQBOT_AI_MODEL:-deepseek-chat}
QQBOT_AI_AUTO_REPLY=${QQBOT_AI_AUTO_REPLY:-false}
QQBOT_TOOL_WEATHER_URL=${QQBOT_TOOL_WEATHER_URL:-https://wttr.in/{city}?format=3}
QQBOT_TOOL_SEARCH_URL=${QQBOT_TOOL_SEARCH_URL:-}
EOF
  chmod 600 "${APP_DIR}/.env"
  ok ".env 已生成"
fi

# ---------- 数据导入 ----------
DATA_FILE="${SCRIPT_DIR}/data.sql"
if [ -f "${DATA_FILE}" ]; then
  if [ "${WITH_DATA}" = "no" ] || [ "${IMPORT_DATA}" = "no" ]; then
    warn "跳过 data.sql 导入"
  elif [ "${MYSQL_LOCAL}" = "1" ]; then
    step "导入历史数据 data.sql"
    if mysql_user_exec "${DB_NAME}" < "${DATA_FILE}"; then
      ok "数据导入完成"
    else
      warn "导入失败：可能表里已有相同主键（重复部署）。已跳过，不影响启动"
    fi
  else
    warn "远程数据库，跳过 data.sql 自动导入"
  fi
fi

# ---------- systemd ----------
step "配置开机自启"
id -u qqbot >/dev/null 2>&1 || useradd --system --home "${APP_DIR}" --shell /usr/sbin/nologin qqbot
chown -R qqbot:qqbot "${APP_DIR}"
chmod 600 "${APP_DIR}/.env"

cat > "/etc/systemd/system/${SERVICE_NAME}.service" <<EOF
[Unit]
Description=QQ Bot Bridge (${SERVICE_NAME})
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=qqbot
Group=qqbot
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env
ExecStart=${NODE_BIN} ${APP_DIR}/dist/index.js
Restart=always
RestartSec=5
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable "${SERVICE_NAME}" >/dev/null 2>&1 || true
systemctl restart "${SERVICE_NAME}"
ok "服务 ${SERVICE_NAME} 已启动"

# ---------- 健康检查 ----------
step "健康检查"
command -v curl >/dev/null 2>&1 || install_pkg curl || true
HEALTH_OK=0
for _ in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${HTTP_PORT}/health" >/dev/null 2>&1; then HEALTH_OK=1; break; fi
  sleep 2
done
if [ "${HEALTH_OK}" = "1" ]; then
  ok "HTTP 接口正常：http://127.0.0.1:${HTTP_PORT}/health"
else
  warn "健康检查未通过，执行：journalctl -u ${SERVICE_NAME} -n 100 --no-pager"
fi

# ---------- Caddy 反代 ----------
if [ -n "${CADDY_DOMAIN}" ]; then
  step "配置 Caddy 反代 ${CADDY_DOMAIN}"
  CADDY_BLOCK="${CADDY_DOMAIN} {
	encode zstd gzip
	reverse_proxy 127.0.0.1:${HTTP_PORT}
}"
  if ! command -v caddy >/dev/null 2>&1; then
    warn "没检测到 caddy，跳过自动配置。装好后把下面这段加到 ${CADDYFILE}："
    printf '\n%s\n\n' "${CADDY_BLOCK}"
  else
    mkdir -p "$(dirname "${CADDY_SITE_FILE}")"
    printf '%s\n' "# QQBot 网页后台（deploy.sh 生成，可重复覆盖）" "${CADDY_BLOCK}" > "${CADDY_SITE_FILE}"
    if [ -f "${CADDYFILE}" ]; then
      if grep -qE "^[[:space:]]*import[[:space:]]+.*$(basename "${CADDY_SITE_FILE}")" "${CADDYFILE}"; then
        ok "${CADDYFILE} 已包含 import，保持原样"
      else
        cp -a "${CADDYFILE}" "/tmp/caddyfile.bak.$(date +%s)"
        {
          printf '\n# QQBot（deploy.sh 追加）\n'
          printf 'import %s\n' "$(basename "${CADDY_SITE_FILE}")"
        } >> "${CADDYFILE}"
        warn "已在 ${CADDYFILE} 末尾追加 import（旧文件备份在 /tmp/caddyfile.bak.*）"
      fi
      if caddy validate --config "${CADDYFILE}" >/dev/null 2>&1; then
        systemctl reload caddy >/dev/null 2>&1 || systemctl restart caddy >/dev/null 2>&1 || true
        ok "Caddy 已重载，访问 https://${CADDY_DOMAIN}/"
      else
        warn "Caddyfile 校验失败，先手动检查：caddy validate --config ${CADDYFILE}"
      fi
    else
      warn "没找到 ${CADDYFILE}，配置已写到 ${CADDY_SITE_FILE}，手动 include 一下"
    fi
  fi
fi

# ---------- 摘要 ----------
PUBLIC_IP=$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || true)
printf '\n%s================ 部署完成 ================%s\n' "$C_G" "$C_0"
printf '程序目录 : %s\n' "${APP_DIR}"
printf '服务名   : %s\n' "${SERVICE_NAME}"
printf '数据库   : %s@%s:%s/%s\n' "${DB_USER}" "${DB_HOST}" "${DB_PORT}" "${DB_NAME}"
printf '数据库密码: 见 %s/.env 的 QQBOT_DB_PASSWORD\n' "${APP_DIR}"
if [ -f "${APP_DIR}/.env" ]; then
  printf '网页 Token: %s\n' "$(grep '^QQBOT_HTTP_TOKEN=' "${APP_DIR}/.env" | cut -d= -f2-)"
fi
printf '服务器出口 IP: %s\n' "${PUBLIC_IP:-未知（手动查一下）}"
printf '\n接下来必须做：\n'
printf '  1) 把上面的出口 IP 加到 QQ 开放平台「IP 白名单」，否则报 40023002\n'
if [ -n "${CADDY_DOMAIN}" ]; then
  printf '  2) 网页后台：https://%s/（Token 见上）\n' "${CADDY_DOMAIN}"
  printf '     若打不开：systemctl status caddy；caddy validate --config %s\n' "${CADDYFILE}"
else
  printf '  2) 本机访问后台：ssh -L %s:127.0.0.1:%s root@服务器IP，然后浏览器开 http://127.0.0.1:%s/\n' "${HTTP_PORT}" "${HTTP_PORT}" "${HTTP_PORT}"
  printf '     或用 Caddy 反代：sudo bash deploy/deploy.sh --caddy bot.example.com\n'
fi
printf '  3) 看日志：journalctl -u %s -f\n\n' "${SERVICE_NAME}"
