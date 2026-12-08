#!/usr/bin/env bash
#=============================================================
# 生成云端一键部署包
#
#   在项目根目录运行：
#     bash scripts/package-deploy.sh              # 不带数据
#     bash scripts/package-deploy.sh --with-data  # 带上本机数据库数据
#
#   产物：dist-deploy/qqbot-deploy-YYYYMMDD-HHMM.tar.gz
#=============================================================
set -euo pipefail

ROOT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "${ROOT_DIR}"

WITH_DATA=0
[ "${1:-}" = "--with-data" ] && WITH_DATA=1

ok()   { printf '\033[32m  ✓ %s\033[0m\n' "$*"; }
step() { printf '\n\033[36m==> %s\033[0m\n' "$*"; }
die()  { printf '\033[31m  ✗ %s\033[0m\n' "$*"; exit 1; }

command -v tar >/dev/null 2>&1 || die "找不到 tar"

step "编译 TypeScript"
npm run build
ok "dist/ 已更新"

if [ "${WITH_DATA}" = "1" ]; then
  step "导出本机数据"
  # 用 sync-db 导出幂等 SQL（不依赖 mysqldump），流水表与含密钥的 settings 不带走
  node scripts/sync-db.mjs --full --no-use \
    --exclude logs,messages,events,command_usage,ai_logs,settings \
    --out deploy/data.sql
  ok "deploy/data.sql 已生成（业务表，可重复导入）"
fi

NAME="qqbot-deploy-$(date +%Y%m%d-%H%M)"
mkdir -p dist-deploy
STAGE="dist-deploy/.stage-$$"
DEST="${STAGE}/${NAME}"
mkdir -p "${DEST}"

step "收集文件"
cp -a dist "${DEST}/"
[ -d public ] && cp -a public "${DEST}/"
cp -f package.json "${DEST}/"
[ -f package-lock.json ] && cp -f package-lock.json "${DEST}/"
cp -f README.md "${DEST}/" 2>/dev/null || true
cp -f CHANGELOG.md "${DEST}/" 2>/dev/null || true
cp -f .env.example "${DEST}/" 2>/dev/null || true
[ -d data ] && cp -a data "${DEST}/" 2>/dev/null || true

# deploy 目录：排除含密钥的 deploy.env，只带示例
mkdir -p "${DEST}/deploy"
for f in deploy/*; do
  [ -f "$f" ] || continue
  case "$(basename "$f")" in
    deploy.env|data.sql) continue ;;
  esac
  cp -f "$f" "${DEST}/deploy/"
done
[ -f deploy/data.sql ] && cp -f deploy/data.sql "${DEST}/deploy/"
[ -f deploy/data.sql ] && ok "已包含 deploy/data.sql"
# 增量迁移目录（老库只补新表时用）
if [ -d deploy/migrations ]; then
  cp -a deploy/migrations "${DEST}/deploy/"
  ok "已包含 deploy/migrations/"
fi
if [ -f deploy/deploy.env ]; then
  printf '\033[33m  ! 已排除 deploy/deploy.env（含密钥），云端请从 deploy.env.example 复制\033[0m\n'
fi

# 确保脚本可执行（Windows 上写出的文件没有 +x）
chmod +x "${DEST}"/deploy/*.sh 2>/dev/null || true

step "打包"
ARCHIVE="dist-deploy/${NAME}.tar.gz"
tar -czf "${ARCHIVE}" -C "${STAGE}" "${NAME}"
rm -rf "${STAGE}"

ok "生成 ${ARCHIVE}（$(du -h "${ARCHIVE}" | cut -f1)）"
printf '\n上传到服务器后：\n'
printf '  tar -xzf %s.tar.gz\n' "${NAME}"
printf '  cd %s\n' "${NAME}"
printf '  cp deploy/deploy.env.example deploy/deploy.env && vi deploy/deploy.env\n'
printf '  sudo bash deploy/deploy.sh\n\n'
