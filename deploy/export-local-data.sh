#!/usr/bin/env bash
#=============================================================
# 本地导出 QQBot 数据 -> deploy/data.sql（部署包会带上它）
#
#   在项目根目录运行：
#     bash deploy/export-local-data.sh          # 业务数据（推荐）
#     bash deploy/export-local-data.sh --all    # 连日志/消息/命令统计一起导
#
#   Windows 需 Git Bash，且 mysqldump 在 PATH 里
#   （MySQL 安装目录的 bin，例如 C:\Program Files\MySQL\MySQL Server 8.0\bin）
#=============================================================
set -euo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT_DIR=$(cd "${SCRIPT_DIR}/.." && pwd)
OUT_FILE="${SCRIPT_DIR}/data.sql"
EXPORT_ALL=0
[ "${1:-}" = "--all" ] && EXPORT_ALL=1

die() { printf '\033[31m  ✗ %s\033[0m\n' "$*"; exit 1; }
ok()  { printf '\033[32m  ✓ %s\033[0m\n' "$*"; }

# Git Bash 里 MySQL 的 bin 常常不在 PATH，按常见安装位置找一遍
find_mysqldump() {
  if command -v mysqldump >/dev/null 2>&1; then
    command -v mysqldump
    return 0
  fi
  for p in \
    "/c/Program Files/MySQL/MySQL Server "*/bin/mysqldump.exe \
    "/c/Program Files (x86)/MySQL/MySQL Server "*/bin/mysqldump.exe \
    "/c/xampp/mysql/bin/mysqldump.exe" \
    "/c/phpstudy_pro/Extensions/MySQL"*/bin/mysqldump.exe \
    "/c/wamp64/bin/mysql/mysql"*/bin/mysqldump.exe \
    "/usr/bin/mysqldump" "/usr/local/bin/mysqldump"; do
    if [ -x "$p" ]; then
      printf '%s\n' "$p"
      return 0
    fi
  done
  return 1
}

MYSQLDUMP=$(find_mysqldump) || die "找不到 mysqldump，把 MySQL 的 bin 目录加进 PATH（例如 C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin）"

ENV_FILE="${ROOT_DIR}/.env"
[ -f "${ENV_FILE}" ] || die "找不到 ${ENV_FILE}"

read_env() {
  grep -E "^$1=" "${ENV_FILE}" | tail -n1 | cut -d= -f2-
}

DB_HOST=$(read_env QQBOT_DB_HOST); DB_HOST=${DB_HOST:-127.0.0.1}
DB_PORT=$(read_env QQBOT_DB_PORT); DB_PORT=${DB_PORT:-3306}
DB_USER=$(read_env QQBOT_DB_USER); DB_USER=${DB_USER:-root}
DB_PASS=$(read_env QQBOT_DB_PASSWORD)
DB_NAME=$(read_env QQBOT_DB_NAME); DB_NAME=${DB_NAME:-qqbot}

TABLES=(bot_checkins bot_countdowns bot_members bot_member_names bot_member_groups bot_groups bot_mc_bindings bot_mc_quota bot_group_config bot_send_targets)
TABLES+=(bot_keywords bot_mod_settings bot_schedules bot_game_stats bot_feeds bot_ai_sessions bot_member_profiles bot_gacha_logs)
if [ "${EXPORT_ALL}" = "1" ]; then
  TABLES+=(bot_logs bot_messages bot_command_usage bot_events bot_mod_violations)
fi

printf '导出 %s@%s:%s/%s\n' "${DB_USER}" "${DB_HOST}" "${DB_PORT}" "${DB_NAME}"
printf '表：%s\n' "${TABLES[*]}"

MYSQL_PWD="${DB_PASS}" "${MYSQLDUMP}" \
  -h "${DB_HOST}" -P "${DB_PORT}" -u "${DB_USER}" \
  --no-create-info --complete-insert --skip-extended-insert \
  --skip-add-locks --skip-disable-keys --single-transaction \
  --set-gtid-purged=OFF --default-character-set=utf8mb4 \
  "${DB_NAME}" "${TABLES[@]}" > "${OUT_FILE}"

SIZE=$(wc -c < "${OUT_FILE}" | tr -d ' ')
if [ "${SIZE}" -lt 100 ]; then
  rm -f "${OUT_FILE}"
  die "导出内容为空，检查库名/表名/密码"
fi

ok "已生成 ${OUT_FILE}（$(du -h "${OUT_FILE}" | cut -f1)）"
printf '  部署时把 data.sql 放在包的 deploy/ 目录里，install 会自动导入。\n'
